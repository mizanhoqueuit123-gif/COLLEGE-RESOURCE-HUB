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
  research: "https://scholar.google.com/scholar?q=instrumentation+engineering+research",
} as const;

export const aeieSemesters: AeieSemester[] = [
  {
    semester: "Semester 3",
    theme: "Circuit and computing foundations",
    summary: "Build the mathematical, network, measurement, and programming base needed for later instrumentation work.",
    subjects: [
      { title: "Circuit Theory", kind: "Core", focus: "Network laws, theorems, transient response, and AC analysis.", resourceHref: nptel.signals, resourceLabel: "Signals & systems", bookHref: books.circuitTheory, bookLabel: "Engineering Circuit Analysis" },
      { title: "Electrical Measurements", kind: "Core", focus: "Measurement standards, bridges, errors, and instrument characteristics.", resourceHref: nptel.instrumentation, resourceLabel: "Industrial instrumentation", bookHref: books.measurements, bookLabel: "Electronic Instrumentation" },
      { title: "Electronic Devices & Circuits", kind: "Core", focus: "Diodes, transistors, biasing, and amplifier fundamentals.", resourceHref: nptel.analog, resourceLabel: "Analog circuits", bookHref: books.electronics, bookLabel: "Microelectronic Circuits" },
      { title: "Data Structures", kind: "Core", focus: "C programming, arrays, stacks, queues, trees, and algorithmic thinking.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.dataStructures, bookLabel: "Data Structures Using C" },
    ],
  },
  {
    semester: "Semester 4",
    theme: "Signals, electronics, and embedded building blocks",
    summary: "Connect sensing, signal representation, analog design, digital logic, and microprocessor architecture.",
    subjects: [
      { title: "Analog Electronics", kind: "Core", focus: "Amplifiers, oscillators, feedback, op-amps, and signal conditioning.", resourceHref: nptel.analog, resourceLabel: "Analog circuits", bookHref: books.electronics, bookLabel: "Microelectronic Circuits" },
      { title: "Digital Electronics", kind: "Core", focus: "Boolean logic, combinational/sequential design, counters, and memories.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.electronics, bookLabel: "Digital electronics references" },
      { title: "Sensors & Transducers", kind: "Core", focus: "Sensor principles, calibration, static/dynamic characteristics, and interfacing.", resourceHref: nptel.instrumentation, resourceLabel: "Industrial instrumentation", bookHref: books.sensors, bookLabel: "Measurement Systems" },
      { title: "Microprocessors & Microcontrollers", kind: "Core", focus: "Processor architecture, assembly, peripherals, timers, and interfacing.", resourceHref: nptel.microprocessors, resourceLabel: "Microprocessors course", bookHref: books.embedded, bookLabel: "Embedded systems reference" },
    ],
  },
  {
    semester: "Semester 5",
    theme: "Control and industrial measurement",
    summary: "Move from individual circuits to feedback systems, plant measurements, process variables, and digital signal analysis.",
    subjects: [
      { title: "Control Systems", kind: "Core", focus: "Feedback, stability, root locus, frequency response, and compensator design.", resourceHref: nptel.controlDomain, resourceLabel: "Control domain", bookHref: books.control, bookLabel: "Modern Control Engineering" },
      { title: "Industrial Instrumentation", kind: "Core", focus: "Measurement of flow, level, pressure, temperature, and industrial variables.", resourceHref: nptel.instrumentation, resourceLabel: "Industrial instrumentation", bookHref: books.instrumentation, bookLabel: "Industrial Instrumentation" },
      { title: "Analytical Instrumentation", kind: "Core", focus: "Chemical analysis, spectroscopy, chromatography, and instrumentation chains.", resourceHref: nptel.instrumentation, resourceLabel: "Measurement foundations", bookHref: books.instrumentation, bookLabel: "Instrumentation reference" },
      { title: "Digital Signal Processing", kind: "Core", focus: "Sampling, transforms, filters, spectral analysis, and digital implementation.", resourceHref: nptel.signals, resourceLabel: "Signals & systems", bookHref: books.dsp, bookLabel: "Discrete-Time Signal Processing" },
    ],
  },
  {
    semester: "Semester 6",
    theme: "Automation, telemetry, and domain instrumentation",
    summary: "Apply measurement and control principles in automated, biomedical, remote-monitoring, and data-acquisition systems.",
    subjects: [
      { title: "Process Control", kind: "Core", focus: "Process modelling, PID tuning, final control elements, and loop performance.", resourceHref: nptel.processControl, resourceLabel: "Process control course", bookHref: books.control, bookLabel: "Control engineering reference" },
      { title: "Telemetry & Telecontrol", kind: "Core", focus: "Remote sensing, data transmission, supervisory control, and reliability.", resourceHref: nptel.controlDomain, resourceLabel: "Control & instrumentation", bookHref: books.instrumentation, bookLabel: "Instrumentation reference" },
      { title: "Biomedical Instrumentation", kind: "Core", focus: "Biopotentials, patient safety, diagnostic equipment, and signal acquisition.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.biomedical, bookLabel: "Biomedical Equipment Technology" },
      { title: "Data Acquisition Systems", kind: "Core", focus: "ADC/DAC, sampling, sensor interfaces, digital buses, and acquisition design.", resourceHref: nptel.microprocessors, resourceLabel: "Microprocessor interfaces", bookHref: books.instrumentation, bookLabel: "Instrumentation reference" },
    ],
  },
  {
    semester: "Semester 7",
    theme: "Intelligent and connected instrumentation",
    summary: "Combine embedded systems, connected sensors, automation, and specialised instrumentation in design-led work.",
    subjects: [
      { title: "VLSI Design", kind: "Core", focus: "CMOS logic, timing, layout concepts, and hardware-system design.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.vlsi, bookLabel: "CMOS VLSI Design" },
      { title: "Internet of Things (IoT)", kind: "Core", focus: "Connected devices, protocols, edge sensing, dashboards, and security.", resourceHref: "https://docs.wokwi.com/guides/esp32", resourceLabel: "ESP32 simulation", bookHref: books.iot, bookLabel: "IoT Principles & Paradigms" },
      { title: "Agricultural Instrumentation", kind: "Elective", focus: "Field sensing, irrigation control, environmental monitoring, and precision farming.", resourceHref: nptel.catalogue, resourceLabel: "NPTEL catalogue", bookHref: books.agriculture, bookLabel: "Precision Agriculture" },
      { title: "PLC, SCADA & Industrial Automation", kind: "Elective", focus: "Ladder logic, supervisory systems, industrial communication, and safe automation.", resourceHref: nptel.processControl, resourceLabel: "Process control course", bookHref: books.instrumentation, bookLabel: "Industrial automation references" },
    ],
  },
  {
    semester: "Semester 8",
    theme: "Research, integration, and professional practice",
    summary: "Synthesize the programme through a project, research reading, specialised electives, and industrial exposure.",
    subjects: [
      { title: "Project Work", kind: "Practice", focus: "Define a measurable problem, validate a prototype, analyse results, and document ethics.", resourceHref: "https://sgsubjects.inflibnet.ac.in/", resourceLabel: "Research repository", bookHref: books.research, bookLabel: "Instrumentation research" },
      { title: "Seminar & Technical Communication", kind: "Practice", focus: "Read papers critically, structure a review, cite sources, and present evidence.", resourceHref: "https://sgsubjects.inflibnet.ac.in/", resourceLabel: "Research repository", bookHref: books.research, bookLabel: "Research discovery" },
      { title: "Smart Sensors & Intelligent Instrumentation", kind: "Elective", focus: "Sensor fusion, embedded inference, communication, and system diagnostics.", resourceHref: nptel.instrumentation, resourceLabel: "Instrumentation course", bookHref: books.sensors, bookLabel: "Measurement Systems" },
      { title: "Advanced Control / Embedded Applications", kind: "Elective", focus: "Select an advanced application area and evidence design decisions with tests.", resourceHref: nptel.controlDomain, resourceLabel: "Control domain", bookHref: books.embedded, bookLabel: "Embedded systems reference" },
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
