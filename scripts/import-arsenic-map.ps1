$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$provinceCodes = @{}
$provinces = Get-Content -Encoding UTF8 -Raw (Join-Path $root 'lib/thailand-provinces.json') | ConvertFrom-Json
foreach ($province in $provinces) {
  $provinceCodes[$province.name] = $province.code
}
$decomposedSaraAm = [string][char]0x0E4D + [char]0x0E32
$saraAm = [string][char]0x0E33
$placeNames = Get-Content -Encoding UTF8 -Raw (Join-Path $root 'arsenic_dataset/arsenic_place_names.json') | ConvertFrom-Json

$entries = foreach ($row in (Import-Csv -Encoding UTF8 (Join-Path $root 'arsenic_dataset/arsenic_dataset.csv'))) {
  # A station code can refer to different locations in different reports.
  $sourceStationKey = "$($row.source_id):$($row.station_key)"
  $stationName = $placeNames.stationsBySource.PSObject.Properties[$sourceStationKey].Value
  if (-not $stationName) {
    $stationName = $placeNames.stations.PSObject.Properties[$row.station_key].Value
  }
  $province = if ($stationName.province) { $stationName.province } else { $row.province }
  $code = $provinceCodes[$province]
  if (-not $code -or $row.sample_matrix -ne 'surface_water' -or
      $row.duplicate_of -or $row.conflict_group -or
      $row.result_status -notin @('measured', 'left_censored', 'not_detected_limit_unknown')) {
    continue
  }

  $value = $null
  $limit = $null
  if ($row.result_status -eq 'measured') {
    if (-not $row.arsenic_ug_l) { throw "Missing concentration in $($row.record_id)" }
    $value = [decimal]$row.arsenic_ug_l / 1000
  } elseif ($row.result_status -eq 'left_censored') {
    if (-not $row.censor_limit_ug_l -or $row.qualifier -notin @('<', [string][char]0x2264)) {
      throw "Missing or invalid reporting limit in $($row.record_id)"
    }
    $limit = [decimal]$row.censor_limit_ug_l / 1000
  }

  $agencyWaters = $placeNames.watersByStationPrefix.PSObject.Properties[$row.agency].Value
  $river = $stationName.water
  if (-not $river -and $agencyWaters) {
    $prefix = [regex]::Match($row.station_code, '^[A-Z]+').Value
    $river = $agencyWaters.PSObject.Properties[$prefix].Value
  }
  if (-not $river) {
    # Keep short names from the report when a table heading or broken PDF glyphs did not leak into the field.
    $river = ($row.waterbody_raw -replace '^\d+\s+', '' -replace '\s+', ' ').Trim().TrimEnd('*').TrimEnd()
    if ($river.Length -gt 64 -or $river -match '[\p{Cc}\p{Co}]' -or $river -eq $row.station_code) {
      $river = ''
    }
  }
  $district = $row.district.Trim()
  $districtNames = $placeNames.districtsByProvince.PSObject.Properties[$province].Value
  if ($district -and $districtNames) {
    $districtCorrection = $districtNames.PSObject.Properties[$district].Value
    if ($districtCorrection) { $district = $districtCorrection }
  }
  if ($stationName -and $stationName.PSObject.Properties['district']) {
    $district = $stationName.district
  }

  [ordered]@{
    id = $row.record_id
    provinceCode = $code
    river = $river.Replace($decomposedSaraAm, $saraAm)
    site = [string]$stationName.site
    station = $row.station_code
    stationKey = $row.station_key
    district = $district.Replace($decomposedSaraAm, $saraAm)
    period = $row.sampling_period
    round = $(if ($row.sampling_round) { [int]$row.sampling_round } else { $null })
    value = $value
    limit = $limit
    qualifier = $row.qualifier
    source = $row.source_file
    sourcePage = [int]$row.source_page
    agency = $row.agency
    dateInconsistent = ($row.quality_flags -split ';') -contains 'source_date_inconsistency'
  }
}

if (-not $entries) { throw 'No reported surface-water samples matched a province' }

$output = Join-Path $root 'lib/thailand-arsenic-measurements.json'
$objects = foreach ($entry in $entries) {
  $properties = foreach ($key in $entry.Keys) {
    $value = if ($null -eq $entry[$key]) { 'null' } else {
      ConvertTo-Json -InputObject $entry[$key] -Compress
    }
    '    "{0}": {1}' -f $key, $value
  }
  "  {`n" + ($properties -join ",`n") + "`n  }"
}
$json = "[`n" + ($objects -join ",`n") + "`n]`n"
[IO.File]::WriteAllText($output, $json, [Text.UTF8Encoding]::new($false))
Write-Output "$($entries.Count) reports across $(($entries.provinceCode | Sort-Object -Unique).Count) provinces"
