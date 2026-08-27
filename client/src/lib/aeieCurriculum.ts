export type AeieSubject = {
  title: string;
  kind: "Core" | "Elective" | "Practice";
  focus: string;
  resourceHref: string;
  resourceLabel: string;
  bookHref: string;
  bookLabel: string;
};

export type AeieSemester = {
  semester: string;
  theme: string;
  summary: string;
  subjects: AeieSubject[];
};

const nptel = {
  instrumentation: "https://nptel.ac.in/courses/108105064",
  processControl: "https://nptel.ac.in/courses/103103037",
  controlDomain: "https://nptel.ac.in/domains/discipline/112?course",
  analog: "https://nptel.ac.in/courses/108106188",
  signals: "https://nptel.ac.in/courses/108104100",
  microprocessors: "https://nptel.ac.in/courses/108105102",
  catalogue: "https://nptel.ac.in/courses",
} as const;

const books = {
  circuitTheory: "https://books.google.com/books?q=Engineering+Circuit+Analysis+Hayt+Kemmerly+Durbin",
  measurements: "https://books.google.com/books?q=Electronic+Instrumentation+and+Measurement+Techniques+Helfrick+Cooper",
  electronics: "https://books.google.com/books?q=Microelectronic+Circuits+Sedra+Smith",
  dataStructures: "https://books.google.com/books?q=Data+Structures+Using+C+Reema+Thareja",
  sensors: "https://books.google.com/books?q=Principles+of+Measurement+Systems+Bentley",
  control: "https://books.google.com/books?q=Modern+Control+Engineering+Ogata",
  instrumentation: "https://books.google.com/books?q=Principles+of+Industrial+Instrumentation+Patranabis",
  dsp: "https://books.google.com/books?q=Discrete-Time+Signal+Processing+Oppenheim+Schafer",
  vlsi: "https://books.google.com/books?q=CMOS+VLSI+Design+Weste+Harris",
  biomedical: "https://books.google.com/books?q=Introduction+to+Biomedical+Equipment+Technology+Carr+Brown",
  iot: "https://books.google.com/books?q=Internet+of+Things+Principles+and+Paradigms",
  agriculture: "https://books.google.com/books?q=Precision+Agriculture+Technology+and+Applications",
  embedded: "https://books.google.com/books?q=Embedded+Systems+Introduction+to+ARM+Cortex+M+Microcontrollers",
  management: "https://books.google.com/books?q=Industrial+Engineering+and+Management+O+P+Khanna",
  networks: "https://books.google.com/books?q=Computer+Networks+Tanenbaum",
  research: "https://scholar.google.com/scholar?q=instrumentation+engineering+research",
} as const;

export const aeieSemesters: AeieSemester[] = [
  {
    semester: "Semester 3",
    theme: "Measurement, sensor, and circuit foundations",
    summary: "Build the essential measurement, transducer, circuit, analog-electronics, and algorithmic base for later instrumentation work.",
    subjects: [
      { title: "Electrical Measurements", kind: "Core", focus: "Measurement standards, bridges, errors, and instrument characteristics.", resourceHref: nptel.instrumentation, resourceLabel: "Industrial instrumentation", bookHref: books.measurements, bookLabel: "Electronic Instrumentation" },
      { title: "Sensors & Transducers", kind: "Core", focus: "Sensor principles, calibration, static/dynamic characteristics, and interfacing.", resourceHref: nptel.instrumentation, resourceLabel: "Industrial instrumentation", bookHref: books.sensors, bookLabel: "Measurement Systems" },
      { title: "Circuit Theory & Networks", kind: "Core", focus: "Network laws, theorems, transient response, and AC analysis.", resourceHref: nptel.signals, resourceLabel: "Signals & systems", bookHref: books.circuitTheory, bookLabel: "Engineering Circuit Analysis" },
      { title: "Analog Electronics & Circuits", kind: "Core", focus: "Diodes, transistors, biasing, amplifiers, oscillators, and signal conditioning.", resourceHref: nptel.analog, resourceLabel: "Analog circuits", bookHref: books.electronics, bookLabel: "Microelectronic Circuits" },
      { title: "Data Structures & Algorithms", kind: "Elective", focus: "C programming, arrays, stacks, queues, trees, and algorithmic thinking.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.dataStructures, bookLabel: "Data Structures Using C" },
    ],
  },
  {
    semester: "Semester 4",
    theme: "Digital, industrial, and computational methods",
    summary: "Develop digital-circuit, industrial-instrumentation, object-oriented-programming, and numerical-problem-solving competence.",
    subjects: [
      { title: "Digital Electronics & Circuits", kind: "Core", focus: "Boolean logic, combinational/sequential design, counters, memories, and digital circuit implementation.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.electronics, bookLabel: "Digital electronics references" },
      { title: "Electronic Measurements & Measuring Instruments", kind: "Core", focus: "Electronic measurement methods, instrument characteristics, measurement errors, and calibration.", resourceHref: nptel.instrumentation, resourceLabel: "Industrial instrumentation", bookHref: books.measurements, bookLabel: "Electronic Instrumentation" },
      { title: "Industrial Instrumentation", kind: "Core", focus: "Measurement of flow, level, pressure, temperature, and industrial process variables.", resourceHref: nptel.instrumentation, resourceLabel: "Industrial instrumentation", bookHref: books.instrumentation, bookLabel: "Industrial Instrumentation" },
      { title: "Object-Oriented Programming (OOP)", kind: "Core", focus: "Classes, objects, inheritance, polymorphism, and maintainable programme design.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.dataStructures, bookLabel: "Programming references" },
      { title: "Numerical Methods & Optimization", kind: "Core", focus: "Numerical solution methods, interpolation, integration, optimisation, and engineering computation.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.control, bookLabel: "Engineering methods reference" },
    ],
  },
  {
    semester: "Semester 5",
    theme: "Power electronics, control, and programmable systems",
    summary: "Apply electronic-power conversion, feedback control, microprocessor interfacing, and selected professional-elective depth.",
    subjects: [
      { title: "Power & Industrial Electronics", kind: "Core", focus: "Power semiconductor devices, converters, inverters, drives, and industrial applications.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.electronics, bookLabel: "Power electronics references" },
      { title: "Control Systems", kind: "Core", focus: "Feedback, stability, root locus, frequency response, and compensator design.", resourceHref: nptel.controlDomain, resourceLabel: "Control domain", bookHref: books.control, bookLabel: "Modern Control Engineering" },
      { title: "Microprocessors & Microcontrollers", kind: "Core", focus: "Processor architecture, assembly, peripherals, timers, and hardware interfacing.", resourceHref: nptel.microprocessors, resourceLabel: "Microprocessors course", bookHref: books.embedded, bookLabel: "Embedded systems reference" },
      { title: "Ultrasonic Instrumentation", kind: "Elective", focus: "Ultrasonic generation, propagation, measurement, imaging, and non-destructive applications.", resourceHref: nptel.instrumentation, resourceLabel: "Instrumentation foundations", bookHref: books.instrumentation, bookLabel: "Instrumentation reference" },
      { title: "Data Structures", kind: "Elective", focus: "Data representation, searching, sorting, trees, and engineering software foundations.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.dataStructures, bookLabel: "Data Structures Using C" },
    ],
  },
  {
    semester: "Semester 6",
    theme: "Process, analytical, and digital instrumentation",
    summary: "Apply process control, analytical methods, and signal processing alongside advanced automation and communication electives.",
    subjects: [
      { title: "Process Control", kind: "Core", focus: "Process modelling, PID tuning, final control elements, and loop performance.", resourceHref: nptel.processControl, resourceLabel: "Process control course", bookHref: books.control, bookLabel: "Control engineering reference" },
      { title: "Analytical Instrumentation", kind: "Core", focus: "Chemical analysis, spectroscopy, chromatography, and instrumentation chains.", resourceHref: nptel.instrumentation, resourceLabel: "Measurement foundations", bookHref: books.instrumentation, bookLabel: "Instrumentation reference" },
      { title: "Digital Signal Processing", kind: "Core", focus: "Sampling, transforms, filters, spectral analysis, and digital implementation.", resourceHref: nptel.signals, resourceLabel: "Signals & systems", bookHref: books.dsp, bookLabel: "Discrete-Time Signal Processing" },
      { title: "Telemetry & Remote Control", kind: "Elective", focus: "Remote sensing, data transmission, supervisory control, and reliability.", resourceHref: nptel.controlDomain, resourceLabel: "Control & instrumentation", bookHref: books.instrumentation, bookLabel: "Instrumentation reference" },
      { title: "Industrial Automation", kind: "Elective", focus: "PLCs, SCADA, instrumentation loops, industrial communication, and safe automation.", resourceHref: nptel.processControl, resourceLabel: "Process control course", bookHref: books.instrumentation, bookLabel: "Industrial automation references" },
      { title: "Computer Networks", kind: "Elective", focus: "Network models, addressing, protocols, and dependable data communication.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.networks, bookLabel: "Computer Networks" },
      { title: "EMI / EMC", kind: "Elective", focus: "Electromagnetic interference sources, compatibility practices, grounding, shielding, and testing.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.instrumentation, bookLabel: "Instrumentation reference" },
    ],
  },
  {
    semester: "Semester 7",
    theme: "Embedded, connected, and specialised systems",
    summary: "Integrate programmable embedded systems, IoT, VLSI, biomedical applications, and industrial-management perspective.",
    subjects: [
      { title: "Microcontroller-Based Embedded Systems", kind: "Core", focus: "Embedded architecture, timers, interfaces, real-time design, and hardware-software integration.", resourceHref: nptel.microprocessors, resourceLabel: "Microprocessors course", bookHref: books.embedded, bookLabel: "Embedded systems reference" },
      { title: "IoT & Applications", kind: "Core", focus: "Connected devices, protocols, edge sensing, dashboards, applications, and security.", resourceHref: "https://docs.wokwi.com/guides/esp32", resourceLabel: "ESP32 simulation", bookHref: books.iot, bookLabel: "IoT Principles & Paradigms" },
      { title: "VLSI Technology", kind: "Core", focus: "CMOS logic, fabrication concepts, timing, layout, and hardware-system design.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.vlsi, bookLabel: "CMOS VLSI Design" },
      { title: "Biomedical Instrumentation", kind: "Elective", focus: "Biopotentials, patient safety, diagnostic equipment, and signal acquisition.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.biomedical, bookLabel: "Biomedical Equipment Technology" },
      { title: "Industrial Management", kind: "Elective", focus: "Production planning, quality, cost, safety, project coordination, and industrial decision-making.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.management, bookLabel: "Industrial Management" },
    ],
  },
  {
    semester: "Semester 8",
    theme: "Specialised instrumentation and professional integration",
    summary: "Synthesize connected and specialised instrumentation through agricultural applications, design work, and research-led professional practice.",
    subjects: [
      { title: "Agricultural Instrumentation", kind: "Elective", focus: "Field sensing, irrigation control, environmental monitoring, and precision farming.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.agriculture, bookLabel: "Precision Agriculture" },
      { title: "Smart Sensors & Intelligent Instrumentation", kind: "Elective", focus: "Sensor fusion, embedded inference, communication, and system diagnostics.", resourceHref: nptel.instrumentation, resourceLabel: "Instrumentation course", bookHref: books.sensors, bookLabel: "Measurement Systems" },
      { title: "Project Work", kind: "Practice", focus: "Define a measurable problem, validate a prototype, analyse results, and document ethics.", resourceHref: "https://sgsubjects.inflibnet.ac.in/", resourceLabel: "Research repository", bookHref: books.research, bookLabel: "Instrumentation research" },
      { title: "Seminar & Technical Communication", kind: "Practice", focus: "Read papers critically, structure a review, cite sources, and present evidence.", resourceHref: "https://sgsubjects.inflibnet.ac.in/", resourceLabel: "Research repository", bookHref: books.research, bookLabel: "Research discovery" },
    ],
  },
];

export const aeieSubjectOptions = aeieSemesters.flatMap(item => item.subjects.map(subject => ({ semester: item.semester, title: subject.title, label: `${item.semester.replace("Semester ", "Sem ")} · ${subject.title}` }))).filter((option, index, options) => options.findIndex(candidate => candidate.title === option.title) === index);

export const aeieSubjectsForUpload = aeieSubjectOptions.map(option => option.label);

export const aeieHubReferences = [
  { label: "UIT Burdwan official website", href: "https://uit.buruniv.ac.in/" },
  { label: "NPTEL Control & Instrumentation", href: nptel.controlDomain },
  { label: "NPTEL course catalogue", href: nptel.catalogue },
  { label: "Shodhganga research repository", href: "https://sgsubjects.inflibnet.ac.in/" },
] as const;
