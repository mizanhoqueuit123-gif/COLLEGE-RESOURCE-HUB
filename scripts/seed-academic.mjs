import postgres from "postgres";

const connectionString = process.env.SUPABASE_DB_URL;
if (!connectionString) throw new Error("SUPABASE_DB_URL is required to seed academic taxonomy.");

const sql = postgres(connectionString, { prepare: false, max: 1 });

const branches = [
  ["CSE", "Computer Science & Engineering", "cse"],
  ["EE", "Electrical Engineering", "ee"],
  ["IT", "Information Technology", "it"],
  ["ECE", "Electronics & Communication Engineering", "ece"],
  ["AEIE", "Applied Electronics & Instrumentation Engineering", "aeie"],
  ["CE", "Civil Engineering", "ce"],
];
const resourceTypes = [
  "Previous Year Question", "Mid Semester Question", "End Semester Question", "Class Test", "Important Question", "Suggestion", "Notes", "Unit Notes", "Lab Report", "Lab Manual", "Assignment", "Tutorial", "Project Report", "Viva Question", "Practical Question", "Syllabus", "Study Material", "Model Question", "Other",
];
const permissions = [
  ["resource.review", "Review resources"], ["taxonomy.manage", "Manage academic taxonomy"], ["user.manage", "Manage users and roles"], ["announcement.manage", "Manage announcements"], ["report.manage", "Resolve reports"], ["analytics.read", "View platform analytics"], ["settings.manage", "Manage platform settings"],
];

// This is a practical, non-official B.Tech baseline for resource classification. Existing
// administrator-created subjects are deliberately retained; the seed only fills missing codes.
const sharedFoundation = {
  1: ["Engineering Mathematics I", "Engineering Physics", "Programming for Problem Solving", "Basic Electrical Engineering", "Engineering Graphics", "Workshop Practice"],
  2: ["Engineering Mathematics II", "Engineering Chemistry", "Basic Electronics Engineering", "Engineering Mechanics", "Communication Skills", "Environmental Science"],
};

const branchSubjects = {
  CSE: {
    3: ["Data Structures", "Discrete Mathematics", "Digital Logic Design", "Object-Oriented Programming", "Computer Organization"],
    4: ["Design and Analysis of Algorithms", "Database Management Systems", "Operating Systems", "Computer Networks", "Software Engineering"],
    5: ["Theory of Computation", "Compiler Design", "Web Technologies", "Machine Learning", "Distributed Systems"],
    6: ["Artificial Intelligence", "Cloud Computing", "Information Security", "Mobile Computing", "Data Analytics"],
    7: ["Internet of Things", "Big Data Analytics", "Software Project Management", "Professional Elective I", "Major Project I"],
    8: ["Blockchain Technology", "Advanced Computer Networks", "Professional Elective II", "Major Project II", "Industrial Training"],
  },
  EE: {
    3: ["Network Theory", "Electrical Machines I", "Analog Electronics", "Electromagnetic Fields", "Electrical Measurements"],
    4: ["Electrical Machines II", "Power Electronics", "Control Systems", "Digital Electronics", "Signals and Systems"],
    5: ["Power Systems I", "Microprocessors and Microcontrollers", "Electrical Drives", "Instrumentation", "Power Semiconductor Devices"],
    6: ["Power Systems II", "Switchgear and Protection", "Digital Signal Processing", "Renewable Energy Systems", "Industrial Electronics"],
    7: ["High Voltage Engineering", "Power Quality", "Smart Grid", "Professional Elective I", "Major Project I"],
    8: ["Energy Management", "Electric Vehicles", "Professional Elective II", "Major Project II", "Industrial Training"],
  },
  IT: {
    3: ["Data Structures", "Discrete Mathematics", "Digital Electronics", "Object-Oriented Programming", "Computer Organization"],
    4: ["Design and Analysis of Algorithms", "Database Management Systems", "Operating Systems", "Computer Networks", "Software Engineering"],
    5: ["Web Technologies", "Information Security", "Data Warehousing and Mining", "Theory of Computation", "Software Testing"],
    6: ["Cloud Computing", "Machine Learning", "Mobile Application Development", "Internet of Things", "Data Analytics"],
    7: ["Big Data Analytics", "Blockchain Technology", "Professional Elective I", "Open Elective I", "Major Project I"],
    8: ["DevOps", "Cyber Security", "Professional Elective II", "Major Project II", "Industrial Training"],
  },
  ECE: {
    3: ["Network Theory", "Electronic Devices", "Digital Electronics", "Signals and Systems", "Electromagnetic Theory"],
    4: ["Analog Communication", "Microprocessors and Microcontrollers", "Control Systems", "Linear Integrated Circuits", "Electronic Measurements"],
    5: ["Digital Communication", "Digital Signal Processing", "VLSI Design", "Antenna and Wave Propagation", "Embedded Systems"],
    6: ["Wireless Communication", "Microwave Engineering", "Optical Communication", "Internet of Things", "Industrial Electronics"],
    7: ["Satellite Communication", "Image Processing", "Professional Elective I", "Open Elective I", "Major Project I"],
    8: ["5G Communication", "RF System Design", "Professional Elective II", "Major Project II", "Industrial Training"],
  },
  AEIE: {
    3: ["Network Theory", "Electronic Devices", "Digital Electronics", "Signals and Systems", "Engineering Thermodynamics"],
    4: ["Analog Electronics", "Sensors and Transducers", "Electrical and Electronic Measurements", "Control Engineering", "Microcontrollers"],
    5: ["Control Systems", "Microprocessors and Microcontrollers", "Industrial Instrumentation", "Process Control", "Digital Signal Processing"],
    6: ["Programmable Logic Controllers and SCADA", "Instrumentation System Design", "Analytical Instrumentation", "Biomedical Instrumentation", "Industrial Automation"],
    7: ["Advanced Process Control", "Robotics and Automation", "Professional Elective I", "Open Elective I", "Major Project I"],
    8: ["Smart Sensors and IoT", "Industrial Safety and Reliability", "Professional Elective II", "Major Project II", "Industrial Training"],
  },
  CE: {
    3: ["Strength of Materials", "Surveying", "Fluid Mechanics", "Engineering Geology", "Building Materials"],
    4: ["Structural Analysis I", "Geotechnical Engineering I", "Hydraulics", "Transportation Engineering I", "Concrete Technology"],
    5: ["Structural Analysis II", "Geotechnical Engineering II", "Design of Reinforced Concrete Structures", "Environmental Engineering I", "Construction Planning and Management"],
    6: ["Steel Structure Design", "Foundation Engineering", "Environmental Engineering II", "Transportation Engineering II", "Water Resources Engineering"],
    7: ["Earthquake Resistant Design", "Remote Sensing and GIS", "Professional Elective I", "Open Elective I", "Major Project I"],
    8: ["Bridge Engineering", "Quantity Surveying", "Professional Elective II", "Major Project II", "Industrial Training"],
  },
};

const slugify = value => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const ordinal = value => `${value}${value === 1 ? "st" : value === 2 ? "nd" : value === 3 ? "rd" : "th"}`;

async function seedSubjects() {
  const branchRows = await sql`SELECT id, code FROM branches`;
  const yearRows = await sql`SELECT id, year_number FROM study_years`;
  const semesterRows = await sql`SELECT id, semester_number FROM semesters`;
  const branchIdByCode = new Map(branchRows.map(row => [row.code, row.id]));
  const yearIdByNumber = new Map(yearRows.map(row => [row.year_number, row.id]));
  const semesterIdByNumber = new Map(semesterRows.map(row => [row.semester_number, row.id]));
  let inserted = 0;

  for (const [branchCode] of branches) {
    const plan = { ...sharedFoundation, ...branchSubjects[branchCode] };
    for (const [semesterText, names] of Object.entries(plan)) {
      const semester = Number(semesterText);
      const branchId = branchIdByCode.get(branchCode);
      const studyYearId = yearIdByNumber.get(Math.ceil(semester / 2));
      const semesterId = semesterIdByNumber.get(semester);
      if (!branchId || !studyYearId || !semesterId) throw new Error(`Missing taxonomy parent for ${branchCode}, semester ${semester}.`);

      for (const [index, name] of names.entries()) {
        const code = `${branchCode}${semester}${String(index + 1).padStart(2, "0")}`;
        const slug = slugify(`${branchCode}-${code}-${name}`);
        const result = await sql`
          INSERT INTO subjects (branch_id, study_year_id, semester_id, code, name, slug, description, is_active)
          VALUES (${branchId}, ${studyYearId}, ${semesterId}, ${code}, ${name}, ${slug}, ${`Standard B.Tech ${ordinal(semester)} semester baseline subject.`}, true)
          ON CONFLICT (branch_id, code) DO NOTHING
        `;
        inserted += result.count;
      }
    }
  }
  return inserted;
}

try {
  for (const [index, [code, name, slug]] of branches.entries()) {
    await sql`INSERT INTO branches (code, name, slug, display_order) VALUES (${code}, ${name}, ${slug}, ${index + 1}) ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, slug=EXCLUDED.slug, display_order=EXCLUDED.display_order`;
  }
  for (let value = 1; value <= 4; value += 1) {
    await sql`INSERT INTO study_years (year_number, label, display_order) VALUES (${value}, ${`${ordinal(value)} Year`}, ${value}) ON CONFLICT (year_number) DO UPDATE SET label=EXCLUDED.label, display_order=EXCLUDED.display_order`;
  }
  for (let value = 1; value <= 8; value += 1) {
    await sql`INSERT INTO semesters (semester_number, label, display_order) VALUES (${value}, ${`${ordinal(value)} Semester`}, ${value}) ON CONFLICT (semester_number) DO UPDATE SET label=EXCLUDED.label, display_order=EXCLUDED.display_order`;
  }
  for (const [index, name] of resourceTypes.entries()) {
    await sql`INSERT INTO resource_types (name, slug, display_order) VALUES (${name}, ${slugify(name)}, ${index + 1}) ON CONFLICT (name) DO UPDATE SET slug=EXCLUDED.slug, display_order=EXCLUDED.display_order`;
  }
  for (const [key, name] of permissions) {
    await sql`INSERT INTO permissions (key, name) VALUES (${key}, ${name}) ON CONFLICT (key) DO UPDATE SET name=EXCLUDED.name`;
  }
  await sql`INSERT INTO settings (key, value) VALUES ('footer_disclaimer', 'This platform is an academic resource initiative and is not an official website of The University of Burdwan unless formally authorized.') ON CONFLICT (key) DO NOTHING`;
  const subjectCount = await seedSubjects();
  console.log(`Academic taxonomy seed completed. Added ${subjectCount} missing baseline subjects without creating resources, activity records, announcements, or user-generated content.`);
} finally {
  await sql.end({ timeout: 5 });
}
