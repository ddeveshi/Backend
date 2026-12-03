const express = require("express");

const app = express();
app.use(express.json());

const cors = require("cors");
app.use(cors());

const port = process.env.PORT || 3000;

// Logger middleware
const morgan = require("morgan");
app.use(morgan("dev"));

// Linking Images
const path = require("path");
const publicPath = path.resolve(__dirname, "images");
app.use("/images", express.static(publicPath));

app.use("/images", (req, res) => {
  res.status(404).send("Image not found");
});

// --------------------Database Connection-------------------
require("dotenv").config({ path: "./config.env" });
const { MongoClient } = require("mongodb");
const uri =
  process.env.MONGODB_PREFIX +
  process.env.MONGODB_USERNAME +
  ":" +
  process.env.MONGODB_PASSWORD +
  process.env.MONGODB_URL;
const client = new MongoClient(uri);

async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
  } catch (err) {
    console.dir(err);
  }
}
connectToMongoDB();

const db = client.db("CST3144_CW");

app.get("/lessons", async (req, res) => {
  try {
    const lessonsCollection = db.collection("lessons");
    const lessons = await lessonsCollection.find({}).toArray();
    res.json(lessons);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error retrieving lessons from the database.");
  }
});

app.post("/orders", async function (req, res) {
  try {
    var order = req.body;
    let result = await db.collection("orders").insertOne(order);
    console.log(result);
    res.status(201).json({
      message: "Order submitted successfully",
      orderId: result.insertedId,
    });
  } catch (error) {
    console.error("Error creating order:", error);

    res.status(500).json({
      message: "Failed to create order",
    });
  }
});

app.put("/lessons/:lessonid", async function (req, res) {
  try {
    const lessonId = Number(req.params.lessonid);

    if (!Number.isSafeInteger(lessonId) || lessonId <= 0) {
      return res.status(400).send("Invalid lesson ID.");
    }

    const result = await db
      .collection("lessons")
      .updateOne({ id: lessonId }, { $set: req.body });

    if (result.matchedCount === 0) {
      return res.status(404).send("Lesson not found.");
    }

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error updating lesson.");
  }
});

// Challenge task: Search Functionality
app.get("/lessons/search", async (req, res) => {
  try {
    const q = (req.query.q || "").trim().toLowerCase();
    const lessons = await db.collection("lessons").find({}).toArray();

    // keep a lesson if any of these four fields contains the search text
    const matchingLessons = lessons.filter((lesson) => {
      const text = [
        lesson.subject,
        lesson.location,
        lesson.price,
        lesson.spaces,
      ];
      return text.some((value) => String(value).toLowerCase().includes(q));
    });

    res.json(matchingLessons);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error searching lessons in the database.");
  }
});

// Challenge task: Enrolment Functionality
app.get("/enrolment/:lessonid", async (req, res) => {
  try {
    const lessonId = Number(req.params.lessonid);

    if (!Number.isInteger(lessonId)) {
      return res.status(400).send("Invalid lesson ID.");
    }

    const orders = await db
      .collection("orders")
      .find({ lessonIDs: lessonId })
      .toArray();

    // add up the spaces bought for this lesson in every order
    let enrolment = 0;
    for (const order of orders) {
      const position = order.lessonIDs.indexOf(lessonId);
      enrolment += Number(order.spaces?.[position] || 0);
    }

    res.json({ lessonId, enrolment });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .send("Error retrieving lesson enrolment from the database.");
  }
});

// Challenge task: Teachers
app.get("/teachers", async (req, res) => {
  try {
    const teachersCollection = db.collection("teachers");
    const teachers = await teachersCollection.find({}).toArray();
    res.json(teachers);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error retrieving teachers from the database.");
  }
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
