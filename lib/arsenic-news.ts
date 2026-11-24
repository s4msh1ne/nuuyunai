type AreaNews = {
  provinces: string[];
  title: string;
  source: string;
  date: string;
  href: string;
  image?: string;
};

// Links provide local context. They are never read by the map's measurement logic.
const news: AreaNews[] = [
  {
    provinces: ["58"],
    title: "แม่ฮ่องสอนชี้แจงผลตรวจแม่น้ำสาละวินและแหล่งน้ำประปา",
    source: "Thai PBS",
    date: "23 พ.ย. 2569",
    href: "https://www.thaipbs.or.th/news/content/573168",
    image: "/news/573168.webp",
  },
  {
    provinces: ["50", "57"],
    title: "กรมวิทยาศาสตร์การแพทย์เก็บตัวอย่างน้ำและอาหารในเชียงราย–เชียงใหม่",
    source: "Thai PBS",
    date: "19 พ.ย. 2569",
    href: "https://www.thaipbs.th/news/content/572963",
    image: "/news/572963.webp",
  },
  {
    provinces: ["50", "57"],
    title: "ไทยเตรียมหารือเมียนมาเรื่องจุดตรวจคุณภาพน้ำแม่น้ำกกและแม่น้ำสาย",
    source: "Thai PBS",
    date: "19 พ.ย. 2569",
    href: "https://www.thaipbs.th/news/content/572956",
    image: "/news/572956.webp",
  },
  {
    provinces: ["50", "57"],
    title: "เก็บตัวอย่างน้ำผิวดินแม่น้ำกก สาย รวก และโขง รอบที่ 25",
    source: "สำนักงานสิ่งแวดล้อมและควบคุมมลพิษที่ 1",
    date: "พ.ย. 2569",
    href: "https://epo01.pcd.go.th/th/news/detail/194274",
    image: "/news/194274.webp",
  },
  {
    provinces: ["42"],
    title: "ภาคประชาสังคมเชียงคานติดตามผลต่อการผลิตน้ำประปาริมโขง",
    source: "มติชน",
    date: "19 พ.ย. 2569",
    href: "https://www.matichon.co.th/region/news_5982013",
    image: "/news/5982013.webp",
  },
  {
    provinces: ["43"],
    title: "หนองคายตั้งศูนย์เฝ้าระวังสารหนูในแม่น้ำโขง",
    source: "PPTV HD 36",
    date: "19 พ.ย. 2569",
    href: "https://www.pptvhd36.com/news/สังคม/287459",
    image: "/news/287459.webp",
  },
  {
    provinces: ["57"],
    title: "กรมควบคุมมลพิษติดตามผลคัดกรองสารหนูที่บ้านหัวฝาย แม่สาย",
    source: "Thai PBS",
    date: "พ.ย. 2569",
    href: "https://www.thaipbs.th/news/content/572485",
    image: "/news/572485.webp",
  },
  {
    provinces: ["57"],
    title: "กรมอนามัยแนะนำการใช้น้ำและแหล่งน้ำสำรองในแม่สาย",
    source: "กรมอนามัย",
    date: "พ.ย. 2569",
    href: "https://anamai.moph.go.th/th/news-anamai/45351",
    image: "/news/45351.webp",
  },
  {
    provinces: ["50", "57", "58", "42", "43", "38", "48"],
    title: "กรมควบคุมโรครายงานการเฝ้าระวังสุขภาพประชาชนใน 7 จังหวัด",
    source: "Thai PBS",
    date: "พ.ย. 2569",
    href: "https://www.thaipbs.or.th/news/content/572085",
    image: "/news/572085.webp",
  },
  {
    provinces: ["42", "43", "38", "48"],
    title: "รายงานคุณภาพน้ำแม่น้ำโขง รอบเดือนกันยายน 2569",
    source: "สำนักงานสิ่งแวดล้อมและควบคุมมลพิษที่ 9",
    date: "18 ต.ค. 2569",
    href: "https://epo09.pcd.go.th/th/news/detail/193553/",
    image: "/news/193553.webp",
  },
  {
    provinces: ["42", "43", "38", "48"],
    title: "รายงานคุณภาพน้ำแม่น้ำโขง รอบเดือนสิงหาคม 2569",
    source: "สำนักงานสิ่งแวดล้อมและควบคุมมลพิษที่ 9",
    date: "18 ต.ค. 2569",
    href: "https://epo09.pcd.go.th/th/news/detail/193552",
    image: "/news/193552.webp",
  },
  {
    provinces: ["50", "57"],
    title: "ติดตามผลตรวจน้ำผิวดินแม่น้ำกก สาย รวก และโขง รอบที่ 22",
    source: "THE STANDARD",
    date: "19 ก.ย. 2569",
    href: "https://thestandard.co/thai-rivers-arsenic-lead/",
    image: "/news/thai-rivers.webp",
  },
  {
    provinces: ["58"],
    title: "กรมควบคุมมลพิษรายงานการตรวจแม่น้ำสาละวิน 6 จุด",
    source: "Thai PBS",
    date: "22 ก.ค. 2569",
    href: "https://www.thaipbs.or.th/news/content/508600",
    image: "/news/508600.webp",
  },
  {
    provinces: ["50", "57"],
    title: "ผลตรวจแม่น้ำกกและแม่น้ำสาย รอบที่ 18",
    source: "The Nation",
    date: "26 พ.ค. 2569",
    href: "https://www.nationthailand.com/news/general/40066680",
    image: "/news/40066680.webp",
  },
  {
    provinces: ["80"],
    title: "งานวิจัยย้อนหลังเรื่องสารหนูในพื้นที่ร่อนพิบูลย์",
    source: "คลังความรู้มหาวิทยาลัยสงขลานครินทร์",
    date: "ข้อมูลย้อนหลัง",
    href: "https://kb.psu.ac.th/items/c79bff8f-b856-474b-879d-db6246065e19",
  },
];

export function getAreaNews(code: string) {
  return news.filter(({ provinces }) => provinces.includes(code));
}
