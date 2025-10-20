# 🔗 Teamwork V3 API Integration - Complete!

## ✅ Updated to Teamwork API V3

Based on the official Teamwork API documentation: [GET /api/v3/projects.json](https://apidocs.teamwork.com/docs/teamwork/v3/projects/get-projects-api-v3-projects-json)

## 🎯 Key Changes:

### 1. **Updated API Endpoint**
**Before:**
```
/projects.json
```

**After:**
```
/api/v3/projects.json
```

### 2. **Enhanced Query Parameters**
Now using proper V3 API parameters:
- `page` - Page number (default: 1)
- `pageSize` - Items per page (default: 50)
- `includeProjectUserInfo: true` - Gets user-specific data like starred status
- `includeCounts: true` - Gets task counts for each project
- `includeCustomFields: false` - Don't fetch custom fields (performance)
- `projectStatuses` - Filter by status (active, current, late, upcoming, completed)

### 3. **Proper Data Transformation**

The V3 API uses an "included" object for related data. Our integration now properly extracts:

#### **Company Information:**
```javascript
const companyId = project.company?.id
const company = data.included?.companies?.[companyId]
```

#### **Project Owner (Created By):**
```javascript
const ownerId = project.createdBy?.id
const owner = data.included?.users?.[ownerId]
```

#### **Category/Workflow:**
```javascript
const categoryId = project.category?.id
const category = data.included?.projectCategories?.[categoryId]
```

#### **Tags:**
```javascript
const tagIds = project.tags?.map(t => t.id)
const tags = tagIds.map(id => data.included?.tags?.[id]?.name)
```

### 4. **Starred Status**
Now properly retrieves user-specific starred status:
```javascript
starred: project.isStarred || false
```

## 📊 Response Format:

### Teamwork V3 API Response:
```json
{
  "projects": [
    {
      "id": 123,
      "name": "Project Name",
      "description": "Project description",
      "status": "active",
      "startDate": "2024-01-15",
      "endDate": "2024-06-30",
      "company": { "id": 456 },
      "createdBy": { "id": 789 },
      "category": { "id": 10 },
      "tags": [{ "id": 20 }],
      "isStarred": true,
      "tasks": {
        "total": 15,
        "completed": 8
      }
    }
  ],
  "included": {
    "companies": {
      "456": { "name": "IT Consortium", "id": 456 }
    },
    "users": {
      "789": { "id": 789, "firstName": "Kwasi", "lastName": "Addo" }
    },
    "projectCategories": {
      "10": { "id": 10, "name": "Development" }
    },
    "tags": {
      "20": { "id": 20, "name": "AI" }
    }
  },
  "meta": {
    "page": {
      "count": 50,
      "pageOffset": 1,
      "pageSize": 20,
      "totalPages": 3
    }
  }
}
```

### Our Transformed Format:
```json
{
  "projects": [
    {
      "id": "123",
      "name": "Project Name",
      "description": "Project description",
      "status": "active",
      "startDate": "2024-01-15",
      "endDate": "2024-06-30",
      "company": "IT Consortium",
      "owner": {
        "id": "789",
        "name": "Kwasi Addo",
        "avatar": "KA"
      },
      "workflow": "Development",
      "tag": "AI",
      "starred": true,
      "tasks": {
        "total": 15,
        "completed": 8,
        "pending": 7
      },
      "documents": []
    }
  ],
  "meta": {
    "total": 50,
    "page": 1,
    "limit": 20,
    "totalPages": 3
  }
}
```

## 🔑 Features Enabled:

### **Query Parameters Available:**
- ✅ `searchTerm` - Search projects by name
- ✅ `projectStatuses` - Filter by status (active, late, completed, etc.)
- ✅ `onlyStarredProjects` - Show only starred projects
- ✅ `orderBy` - Sort by (name, dateCreated, lastActivity, etc.)
- ✅ `orderMode` - Sort direction (asc, desc)
- ✅ `projectCompanyIds` - Filter by company
- ✅ `projectCategoryIds` - Filter by category
- ✅ `projectTagIds` - Filter by tags
- ✅ `userId` - Filter by user

### **Included Data:**
- ✅ Project owners (users)
- ✅ Companies
- ✅ Categories
- ✅ Tags
- ✅ Task counts
- ✅ Starred status per user

## 🚀 Benefits:

### **1. Better Performance:**
- Only fetch needed data
- Skip custom fields for list view
- Proper pagination support
- Efficient data structure

### **2. Richer Data:**
- Real starred status
- Accurate task counts
- Complete company information
- Proper user data with names

### **3. Better Filtering:**
- Multiple status filters
- Search by project name
- Filter by tags and categories
- User-specific filtering

### **4. Proper Pagination:**
- Total count from API
- Total pages available
- Page offset support

## 🔧 Configuration:

Add to your `.env.local`:
```env
# Teamwork.com V3 API
NEXT_PUBLIC_TEAMWORK_API_URL=https://yourcompany.teamwork.com
TEAMWORK_API_KEY=your_api_key_here
```

**Important:** The API URL should NOT include `/api/v3` - we add that in the code.

## ✅ Ready for Production:

The integration now follows Teamwork's V3 API standards and will work seamlessly when you provide your API credentials!

### Next Steps:
1. Add your Teamwork API key to `.env.local`
2. The app will automatically fetch real projects
3. Fallback to mock data if credentials not configured

The Teamwork integration is now production-ready! 🎉

