import express from "express";
import { MongoClient } from "mongodb";
import OpenAI from "openai";
import twilio from "twilio";

const router = express.Router();

const hospitals = [
  {
    id: "1",
    name: "Surendra Hospital",
    phone: "04142 236999",
    address: "Cuddalore, Tamil Nadu",
    map: "https://www.google.com/maps/search/?api=1&query=Surendra+Hospital+Cuddalore",
    doctors: ["Selvi"]
  },
  {
    id: "2",
    name: "Government Head Quarters Hospital Cuddalore",
    phone: "04142-230052",
    address: "Cuddalore, Tamil Nadu",
    map: "https://www.google.com/maps/search/?api=1&query=Government+Head+Quarters+Hospital+Cuddalore",
    doctors: ["Gopi"]
  },
  {
    id: "3",
    name: "Vasandham Hospital",
    phone: "",
    address: "Cuddalore, Tamil Nadu",
    map: "https://www.google.com/maps/search/?api=1&query=Vasandham+Hospital+Cuddalore",
    doctors: ["Karunugaran"]
  },
  {
    id: "4",
    name: "Maruthi Hospital",
    phone: "",
    address: "Cuddalore, Tamil Nadu",
    map: "https://www.google.com/maps/search/?api=1&query=Maruthi+Hospital+Cuddalore",
    doctors: ["Karan"]
  },
  {
    id: "5",
    name: "Thulasi Hospital",
    phone: "",
    address: "Cuddalore, Tamil Nadu",
    map: "https://www.google.com/maps/search/?api=1&query=Thulasi+Hospital+Cuddalore",
    doctors: ["Monoj"]
  },
  {
    id: "6",
    name: "Saravana Hospital",
    phone: "+91 4142 231662",
    address:
      "47 Gundusalai Road, Near Collector Office, Alpet, Cuddalore, Tamil Nadu 607001",
    map: "https://www.google.com/maps/search/?api=1&query=Saravana+Hospital+Cuddalore",
    doctors: ["Sam", "Sai"]
  },
  {
    id: "7",
    name: "Be Well Hospitals Cuddalore",
    phone: "+91 9698 300 300",
    address:
      "Bharathi Road, Manjakuppam, Cuddalore, Tamil Nadu 607001",
    map: "https://www.google.com/maps/search/?api=1&query=Be+Well+Hospitals+Cuddalore",
    doctors: ["Jayakumar"]
  },
  {
    id: "8",
    name: "Nandhan Hospital",
    phone: "",
    address: "Cuddalore, Tamil Nadu",
    map: "https://www.google.com/maps/search/?api=1&query=Nandhan+Hospital+Cuddalore",
    doctors: ["Ravi"]
  }
];

const doctors = {
  "1": [
    { name: "Selvi", available: true }
  ],
  "2": [
    { name: "Gopi", available: true }
  ],
  "3": [
    { name: "Karunugaran", available: true }
  ],
  "4": [
    { name: "Karan", available: true }
  ],
  "5": [
    { name: "Monoj", available: true }
  ],
  "6": [
    { name: "Sam", available: true },
    { name: "Sai", available: true }
  ],
  "7": [
    { name: "Jayakumar", available: true }
  ],
  "8": [
    { name: "Ravi", available: true }
  ]
};

let memoryTokens = [];

let mongoPromise;

async function getDatabase() {
  if (!process.env.MONGODB_URI) {
    return null;
  }

  if (!mongoPromise) {
    const client = new MongoClient(process.env.MONGODB_URI);

    mongoPromise = client
      .connect()
      .then(() =>
        client.db(process.env.MONGODB_DB || "smartcare")
      );
  }

  return mongoPromise;
}

async function saveToken(token) {
  const db = await getDatabase();

  if (db) {
    await db.collection("tokens").insertOne(token);
  } else {
    memoryTokens.push(token);
  }
}

async function getTodayTokenCount(hospitalId, doctor) {
  const start = new Date();

  start.setHours(0, 0, 0, 0);

  const db = await getDatabase();

  if (db) {
    return db.collection("tokens").countDocuments({
      hospitalId,
      doctor,
      createdAt: {
        $gte: start
      }
    });
  }

  return memoryTokens.filter(
    item =>
      item.hospitalId === hospitalId &&
      item.doctor === doctor &&
      new Date(item.createdAt) >= start
  ).length;
}

async function sendWhatsApp(message) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const auth = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM;
  const to = process.env.WHATSAPP_NOTIFY_TO;

  if (!sid || !auth || !from || !to) {
    return {
      sent: false,
      reason: "Twilio is not configured"
    };
  }

  try {
    const client = twilio(sid, auth);

    const result = await client.messages.create({
      from,
      to,
      body: message
    });

    return {
      sent: true,
      sid: result.sid
    };
  } catch (error) {
    return {
      sent: false,
      reason: error.message
    };
  }
}

router.get("/health", (req, res) => {
  res.json({
    success: true,
    message: "SmartCare backend is working"
  });
});

router.get("/hospitals", (req, res) => {
  res.json(hospitals);
});

router.get("/doctors/:hospitalId", (req, res) => {
  res.json(
    doctors[req.params.hospitalId] || []
  );
});

router.post("/tokens", async (req, res) => {
  try {
    const {
      patientName,
      phone,
      hospitalId,
      doctor
    } = req.body;

    if (
      !patientName ||
      !phone ||
      !hospitalId ||
      !doctor
    ) {
      return res.status(400).json({
        error:
          "Patient name, mobile number, hospital and doctor are required"
      });
    }

    const cleanPhone = String(phone).replace(/\D/g, "");

    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      return res.status(400).json({
        error:
          "Enter a valid 10-digit Indian mobile number"
      });
    }

    const hospital = hospitals.find(
      h => h.id === String(hospitalId)
    );

    if (!hospital) {
      return res.status(400).json({
        error: "Hospital not found"
      });
    }

    const doctorExists =
      (doctors[hospitalId] || []).some(
        d =>
          d.name === doctor &&
          d.available
      );

    if (!doctorExists) {
      return res.status(400).json({
        error: "Doctor is not available"
      });
    }

    const count =
      await getTodayTokenCount(
        String(hospitalId),
        doctor
      );

    const token =
      `${hospitalId}-${String(
        count + 1
      ).padStart(3, "0")}`;

    const tokenData = {
      token,
      patientName,
      phone: cleanPhone,
      hospitalId: String(hospitalId),
      hospital: hospital.name,
      doctor,
      createdAt: new Date()
    };

    await saveToken(tokenData);

    const message =
`SmartCare Cuddalore
New Patient Token

Patient: ${patientName}
Token: ${token}
Hospital: ${hospital.name}
Doctor: Dr. ${doctor}
Mobile: ${cleanPhone}`;

    const whatsapp =
      await sendWhatsApp(message);

    res.json({
      success: true,
      token: tokenData,
      whatsapp
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      error: "Unable to generate token"
    });
  }
});

router.post("/ai-help", async (req, res) => {
  const question =
    String(req.body.question || "").trim();

  if (!question) {
    return res.status(400).json({
      error: "Please ask a question"
    });
  }

  if (!process.env.OPENAI_API_KEY) {
    return res.json({
      answer:
        "AI Helper is not configured yet. Add OPENAI_API_KEY in Vercel Environment Variables."
    });
  }

  try {
    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });

    const response =
      await openai.responses.create({
        model:
          process.env.OPENAI_MODEL || "gpt-5",

        instructions:
          "You are SmartCare's general health information assistant. Give short, safe educational information. Do not diagnose or prescribe medicine. Encourage professional medical care for urgent or serious symptoms.",

        input: question
      });

    res.json({
      answer: response.output_text
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      error: "AI Helper temporarily unavailable"
    });
  }
});

export default router;
