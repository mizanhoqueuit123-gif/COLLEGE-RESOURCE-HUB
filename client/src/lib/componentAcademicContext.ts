export type AcademicContext = {
  focus: string;
  subjects: Array<{ semester: string; subject: string }>;
  labUse: string;
  resourceQuery: string;
};

type ComponentSignals = { title: string; objectType: string; summary: string; details: string };

const matchers: Array<{ test: RegExp; context: AcademicContext }> = [
  {
    test: /\b(sensor|transducer|lm35|thermistor|thermocouple|ldr|strain gauge|pressure sensor|ultrasonic)\b/i,
    context: {
      focus: "This is a core sensing and signal-conditioning example used when studying how physical variables become measurable electrical signals.",
      subjects: [{ semester: "Semester 3", subject: "Sensors & Transducers" }, { semester: "Semester 4", subject: "Industrial Instrumentation" }, { semester: "Semester 8", subject: "Smart Sensors & Intelligent Instrumentation" }],
      labUse: "Typical lab connection: calibrate the sensor, record input-versus-output data, and discuss accuracy, sensitivity, and signal conditioning.",
      resourceQuery: "Sensors Transducers",
    },
  },
  {
    test: /\b(transistor|bjt|bc5\d+|bc1\d+|mosfet|jfet|diode|rectifier|scr|triac|igbt)\b/i,
    context: {
      focus: "This component supports the analogue and power-electronics pathway: switching, amplification, biasing, and controlled energy conversion.",
      subjects: [{ semester: "Semester 3", subject: "Analog Electronics & Circuits" }, { semester: "Semester 5", subject: "Power & Industrial Electronics" }, { semester: "Semester 6", subject: "Industrial Automation" }],
      labUse: "Typical lab connection: verify the device marking and pinout, then measure its transfer, switching, or amplification behaviour using a protected test circuit.",
      resourceQuery: "Analog Electronics",
    },
  },
  {
    test: /\b(op amp|operational amplifier|lm358|lm324|ua741|741|comparator|amplifier|filter)\b/i,
    context: {
      focus: "Operational-amplifier and filter building blocks are central to analogue signal conditioning before measurement, control, or digital conversion.",
      subjects: [{ semester: "Semester 3", subject: "Analog Electronics & Circuits" }, { semester: "Semester 4", subject: "Electronic Measurements & Measuring Instruments" }, { semester: "Semester 6", subject: "Digital Signal Processing" }],
      labUse: "Typical lab connection: build and compare inverting, non-inverting, comparator, or active-filter responses with measured gain and bandwidth.",
      resourceQuery: "Analog Electronics",
    },
  },
  {
    test: /\b(arduino|esp32|microcontroller|microprocessor|8051|arm|raspberry pi|embedded)\b/i,
    context: {
      focus: "Programmable hardware connects component-level interfacing with real-time embedded measurement and control systems.",
      subjects: [{ semester: "Semester 5", subject: "Microprocessors & Microcontrollers" }, { semester: "Semester 7", subject: "Microcontroller-Based Embedded Systems" }, { semester: "Semester 7", subject: "IoT & Applications" }],
      labUse: "Typical lab connection: read a peripheral or sensor, validate the timing and logic levels, then document the interface and firmware behaviour.",
      resourceQuery: "Microcontrollers",
    },
  },
  {
    test: /\b(resistor|capacitor|inductor|breadboard|potentiometer|switch|led)\b/i,
    context: {
      focus: "These fundamental parts underpin circuit construction, measurement practice, analogue signal conditioning, and basic digital interfacing.",
      subjects: [{ semester: "Semester 3", subject: "Circuit Theory & Networks" }, { semester: "Semester 3", subject: "Electrical Measurements" }, { semester: "Semester 4", subject: "Digital Electronics & Circuits" }],
      labUse: "Typical lab connection: identify the rating or value, compare measured versus nominal behaviour, and document circuit observations safely.",
      resourceQuery: "Circuit Theory",
    },
  },
  {
    test: /\b(relay|solenoid|motor driver|contactor|plc|actuator)\b/i,
    context: {
      focus: "Actuation and switching components bridge low-power instrumentation signals with industrial control and automation hardware.",
      subjects: [{ semester: "Semester 5", subject: "Control Systems" }, { semester: "Semester 6", subject: "Process Control" }, { semester: "Semester 6", subject: "Industrial Automation" }],
      labUse: "Typical lab connection: identify control and load terminals, isolate the power stage, and document the switching or control-loop response.",
      resourceQuery: "Industrial Automation",
    },
  },
];

const generalElectronics: AcademicContext = {
  focus: "This identified electronic item can be studied through the AEIE foundations that connect circuits, measurement, signal conditioning, and practical instrumentation.",
  subjects: [{ semester: "Semester 3", subject: "Circuit Theory & Networks" }, { semester: "Semester 3", subject: "Analog Electronics & Circuits" }, { semester: "Semester 4", subject: "Electronic Measurements & Measuring Instruments" }],
  labUse: "Typical lab connection: confirm visible markings and ratings, then compare measured behaviour with the prescribed circuit or instrument manual.",
  resourceQuery: "Electronics",
};

/** Static, zero-storage learning map for an already-normalized live scanner result. */
export function getAcademicContext(signals: ComponentSignals): AcademicContext {
  const searchable = `${signals.title} ${signals.objectType} ${signals.summary} ${signals.details}`;
  return matchers.find(matcher => matcher.test.test(searchable))?.context ?? generalElectronics;
}

export function getAcademicResourceHref(query: string) {
  const params = new URLSearchParams({ branch: "aeie", scope: "branch", q: query });
  return `/resources?${params.toString()}`;
}
