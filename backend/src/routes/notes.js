import express from "express";
import mongoose from "mongoose";
import { Note } from "../models/Note.js";

const router = express.Router();

// Middleware: fail fast with 503 if MongoDB is not connected yet
router.use((_req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      error: "Database is not connected yet. Please try again shortly.",
    });
  }
  next();
});

// GET /api/notes - list all notes (newest updated first)
router.get("/", async (_req, res, next) => {
  try {
    const notes = await Note.find().sort({ updatedAt: -1 });
    res.json(notes);
  } catch (err) {
    next(err);
  }
});

// GET /api/notes/:id - get a single note
router.get("/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid note ID" });
    }
    const note = await Note.findById(req.params.id);
    if (!note) {
      return res.status(404).json({ error: "Note not found" });
    }
    res.json(note);
  } catch (err) {
    next(err);
  }
});

// POST /api/notes - create a note
router.post("/", async (req, res, next) => {
  try {
    const { title, description } = req.body;
    if (!title?.trim() || !description?.trim()) {
      return res
        .status(400)
        .json({ error: "Both title and description are required" });
    }

    const note = await Note.create({
      title: title.trim(),
      description: description.trim(),
    });
    res.status(201).json(note);
  } catch (err) {
    next(err);
  }
});

// PUT /api/notes/:id - update a note
router.put("/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid note ID" });
    }

    const { title, description } = req.body;
    if (!title?.trim() || !description?.trim()) {
      return res
        .status(400)
        .json({ error: "Both title and description are required" });
    }

    const note = await Note.findByIdAndUpdate(
      req.params.id,
      { title: title.trim(), description: description.trim() },
      { new: true, runValidators: true }
    );

    if (!note) {
      return res.status(404).json({ error: "Note not found" });
    }
    res.json(note);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/notes/:id - delete a note
router.delete("/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid note ID" });
    }
    const note = await Note.findByIdAndDelete(req.params.id);
    if (!note) {
      return res.status(404).json({ error: "Note not found" });
    }
    res.json({ message: "Note deleted", id: req.params.id });
  } catch (err) {
    next(err);
  }
});

export default router;
