# Setup Instructions for CAPM Frontend

## Environment Variables Issue - SOLVED

The error `POST /undefined/api/auth/login` happens because Next.js hasn't loaded the environment variables yet.

### Solution:

1. **Stop the development server** if it's running:
   - Press `Ctrl + C` in the terminal where `npm run dev` is running

2. **Verify your `.env.local` file** exists in the project root with this content:
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:3001
   NEXT_PUBLIC_TEAMWORK_API_URL=https://yourcompany.teamwork.com
   TEAMWORK_API_KEY=your_teamwork_api_key
   ```

3. **Update the API URL** to match your backend:
   - If your backend is running on a different port, update `NEXT_PUBLIC_API_URL`
   - Example: `NEXT_PUBLIC_API_URL=http://localhost:5000`

4. **Restart the development server**:
   ```bash
   npm run dev
   ```

5. **Try logging in again** - the URL should now be correct!

## Backend Requirements

Your backend API should have these endpoints:

### POST /api/auth/login
**Request:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response (200 OK):**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "123",
    "name": "Kwasi Addo",
    "email": "user@example.com",
    "avatar": "https://example.com/avatar.jpg"
  }
}
```

### POST /api/auth/refresh
**Request:**
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Response (200 OK):**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

### POST /api/auth/logout (Optional)
**Request:**
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Response (200 OK):**
```json
{
  "success": true
}
```

## Common Issues

### Issue: "Cannot connect to backend"
**Solution:** Make sure your backend is running on the port specified in `.env.local`

### Issue: "CORS errors"
**Solution:** Add CORS headers to your backend:
```javascript
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true
}));
```

### Issue: "Environment variables not working"
**Solution:** Always restart the dev server after changing `.env.local`

## Testing Without Backend

If you want to test the UI without a backend:

1. Comment out the login API call temporarily
2. Manually set the auth state in the store
3. Navigate to `/projects` or `/workspace` to see the UI

## Next Steps

1. ✅ Restart the dev server
2. ✅ Make sure backend is running on port 3001 (or update `.env.local`)
3. ✅ Try logging in
4. ✅ Explore the Projects and Workspace features!

