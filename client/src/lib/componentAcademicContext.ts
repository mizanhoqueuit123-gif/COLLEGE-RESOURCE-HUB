export type AcademicContext = {
  targetYear: string;
  targetSemester: string;
  programme: string;
  focus: string;
  subjects: Array<{ semester: string; subject: string }>;
  practicalExperiment: string;
  resourceQuery: string;
};

type ComponentSignals = { title: string; objectType: string; summary: string; details: string };

const matchers: Array<{ test: RegExp; context: AcademicContext }> = [
  {
    test: /\b(sensor|transducer|lm35|thermistor|thermocouple|ldr|strain gauge|pressure sensor|ultrasonic)\b/i,
    context: {
      targetYear: "2nd Year B.Tech",
      targetSemester: "Semester 3",
      programme: "Applied Electronics & Instrumentation Engineering",
      focus: "This sensing element shows how a physical variable is converted into a measurable electrical signal for instrumentation.",
      subjects: [{ semester: "Semester 3", subject: "Sensors & Transducers" }, { semester: "Semester 4", subject: "Industrial Instrumentation" }, { semester: "Semester 8", subject: "Smart Sensors & Intelligent Instrumentation" }],
      practicalExperiment: "Calibrate a temperature or process transducer and plot its input-versus-output static characteristics.",
      resourceQuery: "Sensors Transducers",
    },
  },
  {
    test: /\b(transistor|bjt|bc5\d+|bc1\d+|mosfet|jfet|diode|rectifier|scr|triac|igbt)\b/i,
    context: {
      targetYear: "2nd Year B.Tech",
      targetSemester: "Semester 3",
      programme: "Applied Electronics & Instrumentation Engineering",
      focus: "This active device supports the analogue-electronics foundation for amplification, biasing, switching, and signal conditioning.",
      subjects: [{ semester: "Semester 3", subject: "Analog Electronics & Circuits" }, { semester: "Semester 5", subject: "Power & Industrial Electronics" }, { semester: "Semester 6", subject: "Industrial Automation" }],
      practicalExperiment: "Obtain the common-emitter characteristics of an NPN transistor and verify its DC bias point safely.",
      resourceQuery: "Analog Electronics",
    },
  },
  {
    test: /\b(op amp|operational amplifier|lm358|lm324|ua741|741|comparator|amplifier|filter)\b/i,
    context: {
      targetYear: "2nd Year B.Tech",
      targetSemester: "Semester 3",
      programme: "Applied Electronics & Instrumentation Engineering",
      focus: "This signal-conditioning block is used to amplify, compare, or filter measurement signals before control or digital conversion.",
      subjects: [{ semester: "Semester 3", subject: "Analog Electronics & Circuits" }, { semester: "Semester 4", subject: "Electronic Measurements & Measuring Instruments" }, { semester: "Semester 6", subject: "Digital Signal Processing" }],
      practicalExperiment: "Measure the closed-loop gain of an inverting or non-inverting operational-amplifier circuit.",
      resourceQuery: "Analog Electronics",
    },
  },
  {
    test: /\b(arduino|esp32|microcontroller|microprocessor|8051|arm|raspberry pi|embedded)\b/i,
    context: {
      targetYear: "3rd Year B.Tech",
      targetSemester: "Semester 5",
      programme: "Applied Electronics & Instrumentation Engineering",
      focus: "This programmable hardware is used to connect sensors, peripherals, and control outputs in embedded instrumentation systems.",
      subjects: [{ semester: "Semester 5", subject: "Microprocessors & Microcontrollers" }, { semester: "Semester 7", subject: "Microcontroller-Based Embedded Systems" }, { semester: "Semester 7", subject: "IoT & Applications" }],
      practicalExperiment: "Interface a sensor input and an actuator output with a microcontroller, then document the timing and logic levels.",
      resourceQuery: "Microcontrollers",
    },
  },
  {
    test: /\b(resistor|capacitor|inductor|breadboard|potentiometer|switch|led)\b/i,
    context: {
      targetYear: "2nd Year B.Tech",
      targetSemester: "Semester 3",
      programme: "Applied Electronics & Instrumentation Engineering",
      focus: "This fundamental part supports circuit construction, measurement practice, analogue signal conditioning, and digital interfacing.",
      subjects: [{ semester: "Semester 3", subject: "Circuit Theory & Networks" }, { semester: "Semester 3", subject: "Electrical Measurements" }, { semester: "Semester 4", subject: "Digital Electronics & Circuits" }],
      practicalExperiment: "Measure the nominal component value and compare a series or parallel circuit response with the calculated result.",
      resourceQuery: "Circuit Theory",
    },
  },
  {
    test: /\b(relay|solenoid|motor driver|contactor|plc|actuator)\b/i,
    context: {
      targetYear: "3rd Year B.Tech",
      targetSemester: "Semester 6",
      programme: "Applied Electronics & Instrumentation Engineering",
      focus: "This output-stage component connects low-power instrumentation signals to practical industrial control and automation hardware.",
      subjects: [{ semester: "Semester 5", subject: "Control Systems" }, { semester: "Semester 6", subject: "Process Control" }, { semester: "Semester 6", subject: "Industrial Automation" }],
      practicalExperiment: "Build and document a relay- or PLC-based ON/OFF control loop for a simulated process variable.",
      resourceQuery: "Industrial Automation",
    },
  },
];

const generalElectronics: AcademicContext = {
  targetYear: "2nd Year B.Tech",
  targetSemester: "Semester 3",
  programme: "Applied Electronics & Instrumentation Engineering",
  focus: "This identified electronic item belongs in the foundation path that connects circuit behaviour, measurement, and practical instrumentation.",
  subjects: [{ semester: "Semester 3", subject: "Circuit Theory & Networks" }, { semester: "Semester 3", subject: "Analog Electronics & Circuits" }, { semester: "Semester 4", subject: "Electronic Measurements & Measuring Instruments" }],
  practicalExperiment: "Identify the visible marking, verify the nominal value or rating, and compare measured behaviour with the prescribed circuit manual.",
  resourceQuery: "Electronics",
};

/** Static, zero-storage curriculum map for an already-normalized live scanner result. */
export function getAcademicContext(signals: ComponentSignals): AcademicContext {
  const searchable = `${signals.title} ${signals.objectType} ${signals.summary} ${signals.details}`;
  return matchers.find(matcher => matcher.test.test(searchable))?.context ?? generalElectronics;
}

export function getAcademicResourceHref(query: string) {
  const params = new URLSearchParams({ branch: "aeie", scope: "branch", q: query });
  return `/resources?${params.toString()}`;
}
