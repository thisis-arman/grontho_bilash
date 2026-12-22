import { describe, expect, it } from "vitest";
import type { AdmissionUnit } from "../../../redux/features/admission/admissionApi";
import { checkDepartment, checkUnit, Student } from "./eligibility";

const unit = (patch: Partial<AdmissionUnit>) =>
  ({
    sscYears: [2023, 2024],
    hscYears: [2025, 2026],
    departments: [],
    rules: [
      { groups: ["humanities"], minSsc: 3, minHsc: 2.5, minTotal: 6.5 },
      { groups: ["science"], minSsc: 3.5, minHsc: 3, minTotal: 7, needs: [{ anyOf: ["math"], min: 3.5 }] },
    ],
    ...patch,
  }) as AdmissionUnit;
const student = (patch: Partial<Student>): Student => ({ group: "humanities", ssc: 4, hsc: 4, sscYear: 2024, hscYear: 2026, grades: {}, ...patch });

describe("checkUnit", () => {
  it("accepts a total that is exactly the minimum", () => {
    // 3.35 + 3.15 is 6.5 only after rounding.
    for (const [ssc, hsc] of [[3.4, 3.1], [3.35, 3.15], [4, 2.5], [3.83, 2.67]]) {
      expect(checkUnit(unit({}), student({ ssc, hsc })).status).toBe("yes");
    }
  });
  it("rejects a total just under the minimum and says by how much", () => {
    const v = checkUnit(unit({}), student({ ssc: 3.5, hsc: 2.99 }));
    expect(v.status).toBe("no");
    expect(v.reasons.join()).toContain("0.01");
  });
  it("checks SSC and HSC separately even when the total is enough", () => {
    expect(checkUnit(unit({}), student({ ssc: 2.9, hsc: 5 })).reasons).toHaveLength(1);
    expect(checkUnit(unit({}), student({ ssc: 5, hsc: 2.4 })).reasons).toHaveLength(1);
  });
  it("uses the rule of the student's own group", () => {
    expect(checkUnit(unit({}), student({ ssc: 3.4, hsc: 3.2 })).status).toBe("yes");
    expect(checkUnit(unit({}), student({ group: "science", ssc: 3.4, hsc: 3.2, grades: { math: 5 } })).status).toBe("no");
  });
  it("rejects a group the unit does not take", () => {
    expect(checkUnit(unit({}), student({ group: "business", ssc: 5, hsc: 5 })).status).toBe("no");
  });
  it("checks passing years only when the circular names them", () => {
    expect(checkUnit(unit({}), student({ sscYear: 2022 })).status).toBe("no");
    expect(checkUnit(unit({ sscYears: [] }), student({ sscYear: 2022 })).status).toBe("yes");
    expect(checkUnit(unit({}), student({ hscYear: 2024 })).status).toBe("no");
  });
  it("asks for a missing subject grade instead of guessing", () => {
    const science = (grades: Student["grades"]) => checkUnit(unit({}), student({ group: "science", grades })).status;
    expect(science({})).toBe("check");
    expect(science({ math: 3.5 })).toBe("yes");
    expect(science({ math: 3 })).toBe("no");
    expect(science({ math: 0 })).toBe("no");
  });
});

describe("checkDepartment", () => {
  it("accepts either subject when the circular allows both", () => {
    const d = { name: "Economics", needs: [{ anyOf: ["economics" as const, "math" as const], min: 2 }] };
    expect(checkDepartment(d, student({ grades: { economics: 0, math: 2 } })).status).toBe("yes");
    expect(checkDepartment(d, student({ grades: { economics: 1 } })).status).toBe("check");
    expect(checkDepartment(d, student({ grades: { economics: 1, math: 0 } })).status).toBe("no");
  });
  it("applies the department's own GPA and group", () => {
    expect(checkDepartment({ name: "Law", minSsc: 4, minHsc: 3.5, minTotal: 8 }, student({ ssc: 4, hsc: 3.9 })).status).toBe("no");
    expect(checkDepartment({ name: "Geography", groups: ["humanities"] }, student({ group: "science" })).status).toBe("no");
  });
});
