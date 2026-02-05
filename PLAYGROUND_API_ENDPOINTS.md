# Playground API - Complete Backend Endpoints Specification

## Overview
Backend endpoints for managing AI playground sessions, messages, and code generation with proper session-based conversation management.

---

## Base URL
```
/api/v1/playground
```

**Authentication**: All endpoints require authentication (JWT token in headers)

---

## 1. Sessions Management

### 1.1 Create New Session
**POST** `/api/v1/playground/sessions`

Creates a new empty playground session.

#### Request
```json
{
  "name": "My Playground Session"  // Optional, defaults to "Session X"
}
```

#### Response (201 Created)
```json
{
  "id": "sess_1234567890",
  "name": "My Playground Session",
  "createdAt": "2025-01-28T10:30:00Z",
  "updatedAt": "2025-01-28T10:30:00Z",
  "userId": "user_123"
}
```


### 1.2 Get All Sessions
**GET** `/api/v1/playground/sessions`

Returns all playground sessions for the authenticated user, sorted by most recent first.

#### Query Parameters
```
?page=1          // Optional, default 1
?limit=50        // Optional, default 50
?sortBy=updatedAt // Optional, 'createdAt' or 'updatedAt'
?sortOrder=desc   // Optional, 'asc' or 'desc'
```

#### Response (200 OK)
```json
{
  "sessions": [
    {
      "id": "sess_1234567890",
      "name": "React Components Session",
      "createdAt": "2025-01-28T10:30:00Z",
      "updatedAt": "2025-01-28T15:45:00Z",
    },
    {
      "id": "sess_0987654321",
      "name": "Python Scripts",
      "createdAt": "2025-01-27T14:20:00Z",
      "updatedAt": "2025-01-27T18:30:00Z",
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 2,
    "totalPages": 1
  }
}
```

---

### 1.3 Get Session by ID
**GET** `/api/v1/playground/sessions/{sessionId}`

Returns a single session with its messages.

#### Response (200 OK)
```json
{
  "id": "sess_1234567890",
  "name": "React Components Session",
  "createdAt": "2025-01-28T10:30:00Z",
  "updatedAt": "2025-01-28T15:45:00Z",
  "userId": "user_123",
}
```

---

### 1.4 Update Session (Rename)
**PATCH** `/api/v1/playground/sessions/{sessionId}`

Updates session metadata (currently only name).

#### Request
```json
{
  "name": "Updated Session Name"
}
```

#### Response (200 OK)
```json
{
  "id": "sess_1234567890",
  "name": "Updated Session Name",
  "updatedAt": "2025-01-28T16:00:00Z"
}
```

---

### 1.5 Delete Session
**DELETE** `/api/v1/playground/sessions/{sessionId}`

Deletes a session and all its messages.

#### Response (200 OK)
```json
{
  "success": true,
  "message": "Session deleted successfully"
}
```

---

## 2. Messages Management

### 2.1 Get Messages for Session
**GET** `/api/v1/playground/sessions/{sessionId}/messages`

Returns all messages for a session.

#### Query Parameters
```
?page=1          // Optional
?limit=100       // Optional, default 100
?sortOrder=asc   // Optional, 'asc' or 'desc', default 'asc'
```

#### Response (200 OK)
```json
{
  "messages": [
    {
      "id": "msg_111",
      "sessionId": "sess_1234567890",
      "role": "user",
      "content": "Create a React login form with validation",
      "timestamp": "2025-01-28T10:30:00Z",
      "createdAt": "2025-01-28T10:30:00Z"
    },
    {
      "id": "msg_222",
      "sessionId": "sess_1234567890",
      "role": "assistant",
      "content": "import React, { useState } from 'react';\n\ninterface LoginFormProps {}\n...",
      "timestamp": "2025-01-28T10:30:15Z",
      "createdAt": "2025-01-28T10:30:15Z",
      "language": "typescript",
      "metadata": {
        "tokensUsed": 450,
        "model": "gpt-4"
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 100,
    "total": 12,
    "totalPages": 1
  }
}
```

---

### 2.2 Send Message (Generate Code)
**POST** `/api/v1/playground/sessions/{sessionId}/messages`

Sends a user message and generates AI code response. Creates the assistant message automatically.

#### Request
```json
{
  "content": "Create a Python function to calculate factorial",
  "context": "Building a mathematical library",  // Optional
  "uploadedFiles": [                               // Optional
    {
      "name": "helper.py",
      "content": "def helper():\n    pass",
      "type": "text/x-python"
    }
  ]
}
```

#### Response (201 Created)
```json
{
  "userMessage": {
    "id": "msg_333",
    "sessionId": "sess_1234567890",
    "role": "user",
    "content": "Create a Python function to calculate factorial",
    "timestamp": "2025-01-28T16:00:00Z"
  },
  "assistantMessage": {
    "id": "msg_334",
    "sessionId": "sess_1234567890",
    "role": "assistant",
    "content": "def factorial(n):\n    if n == 0 or n == 1:\n        return 1\n    return n * factorial(n - 1)",
    "timestamp": "2025-01-28T16:00:05Z",
    "language": "python",
    "metadata": {
      "tokensUsed": 180,
      "model": "gpt-4",
      "responseTime": 2.3
    }
  },
  "session": {
    "id": "sess_1234567890",
    "updatedAt": "2025-01-28T16:00:05Z"
  }
}
```

---


---

## 3. File Upload (Optional - if storing files)

### 3.1 Upload Files
**POST** `/api/v1/playground/sessions/{sessionId}/files`

Upload files for a session.

#### Request (multipart/form-data)
```
file: [binary]
```

#### Response (201 Created)
```json
{
  "file": {
    "id": "file_123",
    "sessionId": "sess_1234567890",
    "name": "example.tsx",
    "type": "text/typescript",
    "size": 2048,
    "createdAt": "2025-01-28T16:00:00Z"
  },
  "url": "/api/v1/playground/files/file_123"
}
```

### 3.2 Get Files for Session
**GET** `/api/v1/playground/sessions/{sessionId}/files`

Returns all uploaded files for a session.

#### Response (200 OK)
```json
{
  "files": [
    {
      "id": "file_123",
      "name": "example.tsx",
      "type": "text/typescript",
      "size": 2048,
      "createdAt": "2025-01-28T16:00:00Z"
    }
  ]
}
```

### 3.3 Delete File
**DELETE** `/api/v1/playground/files/{fileId}`

Delete an uploaded file.

#### Response (200 OK)
```json
{
  "success": true
}
```



## Database Schema Suggestions

### Sessions Table
```sql
CREATE TABLE playground_sessions (
  id VARCHAR PRIMARY KEY,
  user_id VARCHAR NOT NULL,
  name VARCHAR NOT NULL,
  created_at TIMESTAMP NOT NULL,
  updated_at TIMESTAMP NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX idx_playground_sessions_user ON playground_sessions(user_id);
CREATE INDEX idx_playground_sessions_user_updated ON playground_sessions(user_id, updated_at DESC);
```

### Messages Table
```sql
CREATE TABLE playground_messages (
  id VARCHAR PRIMARY KEY,
  session_id VARCHAR NOT NULL,
  role VARCHAR NOT NULL, -- 'user' or 'assistant'
  content TEXT NOT NULL,
  language VARCHAR, -- detected language for assistant messages
  created_at TIMESTAMP NOT NULL,
  metadata JSON, -- tokens used, model, response time, etc.
  FOREIGN KEY (session_id) REFERENCES playground_sessions(id) ON DELETE CASCADE
);

CREATE INDEX idx_playground_messages_session ON playground_messages(session_id);
CREATE INDEX idx_playground_messages_session_created ON playground_messages(session_id, created_at ASC);
```

### Files Table (Optional)
```sql
CREATE TABLE playground_files (
  id VARCHAR PRIMARY KEY,
  session_id VARCHAR NOT NULL,
  name VARCHAR NOT NULL,
  content TEXT NOT NULL,
  type VARCHAR NOT NULL,
  size INTEGER NOT NULL,
  created_at TIMESTAMP NOT NULL,
  FOREIGN KEY (session_id) REFERENCES playground_sessions(id) ON DELETE CASCADE
);

CREATE INDEX idx_playground_files_session ON playground_files(session_id);
```

---

## Implementation Notes

### Authentication
All endpoints require authentication via JWT token:
```
Authorization: Bearer {token}
```

The backend should:
1. Extract user ID from JWT token
2. Filter sessions by user ID
3. Only allow users to access their own sessions

### Error Handling

Standard error responses:

**400 Bad Request**
```json
{
  "error": "Validation error",
  "message": "Name is required",
  "field": "name"
}
```

**401 Unauthorized**
```json
{
  "error": "Unauthorized",
  "message": "Invalid or expired token"
}
```

**403 Forbidden**
```json
{
  "error": "Forbidden",
  "message": "You don't have access to this session"
}
```

**404 Not Found**
```json
{
  "error": "Not found",
  "message": "Session not found"
}
```

**500 Internal Server Error**
```json
{
  "error": "Internal server error",
  "message": "Failed to generate code"
}
```

### Rate Limiting
Recommended limits:
- Code generation: 10 requests/minute per user
- Session creation: 5 requests/minute per user
- Get messages: 30 requests/minute per user

### Pagination
Use cursor-based or offset-based pagination:
- Default page size: 50 items
- Maximum page size: 100 items
- Return `total`, `page`, `limit`, `hasMore` in response

---

## Migration Path for Frontend

Once backend is ready, update frontend to use these endpoints:

1. **Replace localStorage with API calls**
2. **Update session management** to use backend CRUD
3. **Update message handling** to store in backend
4. **Use session ID** in AI generation request
5. **Remove local state management** for sessions/messages

### Example Frontend Integration

```typescript
// Fetch sessions on mount
const fetchSessions = async () => {
  const response = await fetch('/api/v1/playground/sessions', {
    headers: { 'Authorization': `Bearer ${token}` }
  })
  const data = await response.json()
  setSessions(data.sessions)
}

// Send message
const sendMessage = async (sessionId: string, content: string) => {
  const response = await fetch(`/api/v1/playground/sessions/${sessionId}/messages`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ content })
  })
  return await response.json()
}
```

---

## Complete Endpoint List

### Sessions
1. `POST /api/v1/playground/sessions` - Create session
2. `GET /api/v1/playground/sessions` - List all sessions
3. `GET /api/v1/playground/sessions/{id}` - Get session
4. `PATCH /api/v1/playground/sessions/{id}` - Update session
5. `DELETE /api/v1/playground/sessions/{id}` - Delete session

### Messages
6. `GET /api/v1/playground/sessions/{id}/messages` - Get messages
7. `POST /api/v1/playground/sessions/{id}/messages` - Send message

### Files (Optional)
8. `POST /api/v1/playground/sessions/{id}/files` - Upload file
10. `GET /api/v1/playground/sessions/{id}/files` - List files
11. `DELETE /api/v1/playground/files/{id}` - Delete file

---



