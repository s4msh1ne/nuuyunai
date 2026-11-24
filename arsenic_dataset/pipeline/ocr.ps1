param([string]$Targets='work/ocr_targets.json')
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
$null=[Windows.Graphics.Imaging.BitmapDecoder,Windows.Foundation,ContentType=WindowsRuntime]
$null=[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
$null=[Windows.Globalization.Language,Windows.Foundation,ContentType=WindowsRuntime]
$null=[Windows.Storage.Streams.InMemoryRandomAccessStream,Windows.Foundation,ContentType=WindowsRuntime]
$null=[Windows.Storage.Streams.DataWriter,Windows.Foundation,ContentType=WindowsRuntime]
$asTask=([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.IsGenericMethod})[0]
function Await($op,$type){$task=$asTask.MakeGenericMethod($type).Invoke($null,@($op));$task.Wait();$task.Result}
$lang=New-Object Windows.Globalization.Language('en-US')
$engine=[Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang)
$list=Get-Content -LiteralPath $Targets -Raw -Encoding UTF8 | ConvertFrom-Json
foreach($item in $list){
 if(Test-Path -LiteralPath $item.output){continue}
 try{
 $s=New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
 $writer=New-Object Windows.Storage.Streams.DataWriter($s)
 $writer.WriteBytes([System.IO.File]::ReadAllBytes($item.image))
 $null=Await ($writer.StoreAsync()) ([uint32]);$null=$writer.DetachStream();$writer.Dispose();$s.Seek(0)
 $decoder=Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($s)) ([Windows.Graphics.Imaging.BitmapDecoder])
 $bitmap=Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
 $result=Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
 $lines=@($result.Lines | ForEach-Object {@{text=$_.Text;words=@($_.Words | ForEach-Object {@{text=$_.Text;x=$_.BoundingRect.X;y=$_.BoundingRect.Y;width=$_.BoundingRect.Width;height=$_.BoundingRect.Height}})}})
 @{source_id=$item.source_id;page=$item.page;engine='Windows.Media.Ocr';language='en-US';text=$result.Text;lines=$lines} | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $item.output -Encoding UTF8
 $bitmap.Dispose();$s.Dispose();Write-Output "$($item.source_id):$($item.page) OK"
 }catch{Write-Output "$($item.source_id):$($item.page) ERROR $_ $($_.Exception.InnerException)"}
}
