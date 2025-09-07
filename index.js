const express = require("express");
const app = express();
const PORT = process.env.PORT || 3000;

// =====================
// BASE VOLUME (sets/tuần)
// =====================
const BASE_MIN = {
  hypertrophy: { squat: 7, bench: 9, deadlift: 6 },
  strength:    { squat: 5, bench: 8, deadlift: 4 },
  peaking:     { squat: 4, bench: 6, deadlift: 3 },
};

const BASE_MAX = {
  hypertrophy: { squat: 14, bench: 17, deadlift: 11 },
  strength:    { squat: 9,  bench: 11, deadlift: 7  },
  peaking:     { squat: 6,  bench: 8.5, deadlift: 4.5 },
};

// Helper: ceil như yêu cầu (2.5 -> 3; 3.1 -> 4)
const ceilUp = (v) => Math.ceil(v);

// =====================
// Modifiers
// =====================

// Giới tính: 'male' | 'female'
const MOD_GENDER_MIN = { male: 0, female: 1.5 };
const MOD_GENDER_MAX = { male: 0, female: 3 };

// Cân nặng theo giới
function weightClassModifierMin({ gender, weightKg }) {
  if (gender === "female") {
    if (weightKg < 56) return 1.5;
    if (weightKg < 75) return 0.5;        // 56–74.9
    if (weightKg <= 90) return -0.5;      // 75–90
    return -1.5;                          // >90
  } else {
    if (weightKg < 75) return 1.5;
    if (weightKg < 100) return 0.5;       // 75–99.9
    if (weightKg <= 125) return -0.5;     // 100–125
    return -1.5;                          // >125
  }
}
function weightClassModifierMax({ gender, weightKg }) {
  if (gender === "female") {
    if (weightKg < 56) return 3;
    if (weightKg < 75) return 1;          // 56–74.9
    if (weightKg <= 90) return -1;        // 75–90
    return -3;                            // >90
  } else {
    if (weightKg < 75) return 3;
    if (weightKg < 100) return 1;         // 75–99.9
    if (weightKg <= 125) return -1;       // 100–125
    return -3;                            // >125
  }
}

// Chiều cao theo giới
function heightModifierMin({ gender, heightCm }) {
  if (gender === "female") {
    if (heightCm < 160) return 1;
    if (heightCm <= 167) return 0.5;
    if (heightCm <= 175) return -0.5;
    return -1;
  } else {
    if (heightCm < 170) return 1;
    if (heightCm <= 182) return 0.5;
    if (heightCm <= 195) return -0.5;
    return -1;
  }
}
function heightModifierMax({ gender, heightCm }) {
  if (gender === "female") {
    if (heightCm < 160) return 2;
    if (heightCm <= 167) return 1;
    if (heightCm <= 175) return -1;
    return -2;
  } else {
    if (heightCm < 170) return 2;
    if (heightCm <= 182) return 1;
    if (heightCm <= 195) return -1;
    return -2;
  }
}

// Kinh nghiệm (năm powerlifting nghiêm túc)
function experienceModifierMin(years) {
  if (years < 4) return -1;
  if (years < 8) return -0.5;      // 4–7
  if (years <= 12) return 0.5;     // 8–12
  return 1;                        // >12
}
function experienceModifierMax(years) {
  if (years < 4) return 2.5;
  if (years < 8) return 2;         // 4–7
  if (years <= 12) return 0;       // 8–12
  return -2;                       // >12
}

// Tuổi
function ageModifierMin(age) {
  if (age < 19) return -1;
  if (age <= 29) return -0.5;
  if (age <= 39) return 0;
  if (age <= 49) return 0.5;
  return 1; // >=50
}
function ageModifierMax(age) {
  if (age < 19) return 2;
  if (age <= 29) return 1;
  if (age <= 39) return 0;
  if (age <= 49) return -0.5;
  return -3; // >=50
}

// Dinh dưỡng: 'deficit' | 'iso_low_protein' | 'iso_or_surplus_good'
function nutritionModifierMin(nutrition) {
  switch (nutrition) {
    case "deficit": return 0.5;                 // tệ
    case "iso_low_protein": return 0;           // tạm ổn
    case "iso_or_surplus_good": return -0.5;    // tốt
    default: return 0;
  }
}
function nutritionModifierMax(nutrition) {
  switch (nutrition) {
    case "deficit": return -2;                  // tệ
    case "iso_low_protein": return 0;           // tạm ổn
    case "iso_or_surplus_good": return 1;       // tốt
    default: return 0;
  }
}

// Ngủ (giờ/ngày)
function sleepModifierMin(hours) {
  if (hours < 5) return 0.5;
  if (hours <= 7) return 0;
  return -0.5; // >7
}
function sleepModifierMax(hours) {
  if (hours < 5) return -2;
  if (hours <= 7) return 0;
  return 1; // >7
}

// Stress: 'high' | 'medium' | 'low'
function stressModifierMin(level) {
  if (level === "high") return 0.5;
  if (level === "medium") return 0;
  if (level === "low") return -0.5;
  return 0;
}
function stressModifierMax(level) {
  if (level === "high") return -2;
  if (level === "medium") return 0;
  if (level === "low") return 1;
  return 0;
}

// =====================
// Core calculator
// =====================
function totalModifierMin(payload) {
  return (
    MOD_GENDER_MIN[payload.gender] +
    weightClassModifierMin(payload) +
    heightModifierMin(payload) +
    experienceModifierMin(payload.experienceYears) +
    ageModifierMin(payload.ageYears) +
    nutritionModifierMin(payload.nutrition) +
    sleepModifierMin(payload.sleepHours) +
    stressModifierMin(payload.stress)
  );
}

function totalModifierMax(payload) {
  return (
    MOD_GENDER_MAX[payload.gender] +
    weightClassModifierMax(payload) +
    heightModifierMax(payload) +
    experienceModifierMax(payload.experienceYears) +
    ageModifierMax(payload.ageYears) +
    nutritionModifierMax(payload.nutrition) +
    sleepModifierMax(payload.sleepHours) +
    stressModifierMax(payload.stress)
  );
}

function ensureStage(stage) {
  const key = String(stage || "").toLowerCase();
  if (!["hypertrophy", "strength", "peaking"].includes(key)) {
    throw new Error("stage must be one of: hypertrophy | strength | peaking");
  }
  return key;
}

function computeVolumes(payload) {
  const stage = ensureStage(payload.stage);

  const minMod = totalModifierMin(payload);
  const maxMod = totalModifierMax(payload);

  const baseMin = BASE_MIN[stage];
  const baseMax = BASE_MAX[stage];

  const min = {
    squat:    ceilUp(baseMin.squat    + minMod),
    bench:    ceilUp(baseMin.bench    + minMod),
    deadlift: ceilUp(baseMin.deadlift + minMod),
  };

  const max = {
    squat:    ceilUp(baseMax.squat    + maxMod),
    bench:    ceilUp(baseMax.bench    + maxMod),
    deadlift: ceilUp(baseMax.deadlift + maxMod),
  };

  return { stage, modifier_min: minMod, modifier_max: maxMod, min, max };
}
app.use(express.json());

// =====================
// API route
// =====================
app.post("/v1/volume", (req, res) => {
  try {
    const {
      stage,                 // 'hypertrophy' | 'strength' | 'peaking'
      gender,                // 'male' | 'female'
      weightKg,              // number
      heightCm,              // number
      experienceYears,       // number
      ageYears,              // number
      nutrition,             // 'deficit' | 'iso_low_protein' | 'iso_or_surplus_good'
      sleepHours,            // number
      stress,                // 'high' | 'medium' | 'low'
    } = req.body || {};

    // kiểm tra cơ bản
    if (!stage || !gender || weightKg == null || heightCm == null ||
        experienceYears == null || ageYears == null ||
        !nutrition || sleepHours == null || !stress) {
      return res.status(400).json({ error: "Missing required fields." });
    }
    if (!["male","female"].includes(gender)) {
      return res.status(400).json({ error: "gender must be 'male' or 'female'." });
    }
    if (!["deficit","iso_low_protein","iso_or_surplus_good"].includes(nutrition)) {
      return res.status(400).json({ error: "invalid nutrition value." });
    }
    if (!["high","medium","low"].includes(stress)) {
      return res.status(400).json({ error: "invalid stress value." });
    }

    const result = computeVolumes({
      stage, gender, weightKg, heightCm, experienceYears, ageYears,
      nutrition, sleepHours, stress
    });

    res.json({ ok: true, input: req.body, result });

  } catch (e) {
    res.status(400).json({ error: e.message || "Bad request" });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 API listening at http://localhost:${PORT}`);
});
