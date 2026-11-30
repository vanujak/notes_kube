<script setup>
import { ref, onMounted } from "vue";
import {
  getBackendInfo,
  getNotes,
  createNote,
  updateNote,
  deleteNote,
} from "./api/notes.js";

const notes = ref([]);
const loading = ref(false);
const saving = ref(false);
const error = ref("");
const backendInfo = ref(null);

const title = ref("");
const description = ref("");
const editingId = ref(null);

async function loadData() {
  loading.value = true;
  error.value = "";
  try {
    const [info, list] = await Promise.all([
      getBackendInfo().catch(() => null),
      getNotes(),
    ]);
    backendInfo.value = info;
    notes.value = list;
  } catch (err) {
    error.value = err.message || "Failed to load notes from backend.";
    try {
      backendInfo.value = await getBackendInfo();
    } catch {
      backendInfo.value = null;
    }
  } finally {
    loading.value = false;
  }
}

async function handleSubmit() {
  const cleanTitle = title.value.trim();
  const cleanDescription = description.value.trim();
  if (!cleanTitle || !cleanDescription) {
    error.value = "Please enter both a title and a description.";
    return;
  }

  saving.value = true;
  error.value = "";
  try {
    if (editingId.value) {
      const updated = await updateNote(editingId.value, {
        title: cleanTitle,
        description: cleanDescription,
      });
      notes.value = notes.value.map((n) =>
        n._id === updated._id ? updated : n
      );
      cancelEdit();
    } else {
      const created = await createNote({
        title: cleanTitle,
        description: cleanDescription,
      });
      notes.value = [created, ...notes.value];
      title.value = "";
      description.value = "";
    }
  } catch (err) {
    error.value = err.message || "Failed to save note.";
  } finally {
    saving.value = false;
  }
}

function startEdit(note) {
  editingId.value = note._id;
  title.value = note.title;
  description.value = note.description;
  error.value = "";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function cancelEdit() {
  editingId.value = null;
  title.value = "";
  description.value = "";
}

async function handleDelete(note) {
  error.value = "";
  try {
    await deleteNote(note._id);
    notes.value = notes.value.filter((n) => n._id !== note._id);
    if (editingId.value === note._id) {
      cancelEdit();
    }
  } catch (err) {
    error.value = err.message || "Failed to delete note.";
  }
}

function formatDate(isoString) {
  if (!isoString) return "";
  return new Date(isoString).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

onMounted(loadData);
</script>

<template>
  <div class="page">
    <header class="header">
      <div>
        <h1>Notes</h1>
        <p class="subtitle">Simple Vue + Node.js + MongoDB app for Kubernetes deployments</p>
      </div>

      <div class="status-bar">
        <span
          class="badge"
          :class="backendInfo?.dbConnected ? 'badge-ok' : 'badge-warn'"
        >
          <span class="dot" />
          <template v-if="backendInfo?.dbConnected">
            Pod: <strong>{{ backendInfo.pod }}</strong>
          </template>
          <template v-else-if="backendInfo">
            Pod: <strong>{{ backendInfo.pod }}</strong> (DB disconnected)
          </template>
          <template v-else>Backend unreachable</template>
        </span>

        <button class="btn btn-secondary" :disabled="loading" @click="loadData">
          {{ loading ? "Refreshing..." : "Refresh" }}
        </button>
      </div>
    </header>

    <div v-if="error" class="alert" role="alert">
      {{ error }}
    </div>

    <main class="layout">
      <section class="card form-card">
        <h2>{{ editingId ? "Edit Note" : "Create Note" }}</h2>
        <form @submit.prevent="handleSubmit" class="note-form">
          <label class="field">
            <span>Title</span>
            <input
              v-model="title"
              type="text"
              placeholder="e.g. Kubernetes Deployment checklist"
              maxlength="200"
              required
            />
          </label>

          <label class="field">
            <span>Description</span>
            <textarea
              v-model="description"
              rows="5"
              placeholder="Write your note description..."
              maxlength="5000"
              required
            />
          </label>

          <div class="form-actions">
            <button type="submit" class="btn btn-primary" :disabled="saving">
              {{
                saving
                  ? "Saving..."
                  : editingId
                    ? "Update Note"
                    : "Add Note"
              }}
            </button>
            <button
              v-if="editingId"
              type="button"
              class="btn btn-secondary"
              @click="cancelEdit"
            >
              Cancel
            </button>
          </div>
        </form>
      </section>

      <section class="notes-section">
        <div class="section-header">
          <h2>All Notes</h2>
          <span class="count">{{ notes.length }} {{ notes.length === 1 ? "note" : "notes" }}</span>
        </div>

        <div v-if="loading && notes.length === 0" class="empty-state">
          Loading notes...
        </div>

        <div v-else-if="notes.length === 0" class="empty-state">
          No notes yet. Create your first note on the left!
        </div>

        <div v-else class="notes-grid">
          <article
            v-for="note in notes"
            :key="note._id"
            class="card note-card"
            :class="{ editing: editingId === note._id }"
          >
            <div class="note-card-header">
              <h3>{{ note.title }}</h3>
              <div class="note-actions">
                <button
                  type="button"
                  class="btn-link"
                  @click="startEdit(note)"
                >
                  Edit
                </button>
                <button
                  type="button"
                  class="btn-link danger"
                  @click="handleDelete(note)"
                >
                  Delete
                </button>
              </div>
            </div>
            <p class="note-description">{{ note.description }}</p>
            <footer class="note-meta">
              Updated {{ formatDate(note.updatedAt) }}
            </footer>
          </article>
        </div>
      </section>
    </main>
  </div>
</template>
