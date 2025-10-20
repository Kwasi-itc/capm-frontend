# CAPM - Project Management Application

A modern Next.js 14 application with AI-powered workspace for generating project documents and Teamwork.com integration.

## Features

- **JWT Authentication** - Secure login with token-based authentication
- **Deep Blue Sidebar** - Teamwork.com inspired navigation design
- **AI-Powered Workspace** - Generate project documents using OpenAI or Anthropic
- **Project Management** - Integration with Teamwork.com API for real project data
- **Responsive Design** - Works on desktop, tablet, and mobile devices

## Tech Stack

- **Frontend:** Next.js 14, TypeScript, Tailwind CSS
- **UI Components:** Shadcn/ui
- **State Management:** Zustand
- **Authentication:** JWT with automatic token refresh
- **AI Integration:** OpenAI GPT-4 & Anthropic Claude
- **API Integration:** Teamwork.com API

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn
- Backend API running (for authentication)
- Teamwork.com API credentials (optional)
- OpenAI or Anthropic API key (optional)

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd capm-frontend
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env.local
```

Edit `.env.local` with your configuration:
```env
# Backend API
NEXT_PUBLIC_API_URL=http://localhost:3001

# Teamwork.com (optional)
NEXT_PUBLIC_TEAMWORK_API_URL=https://yourcompany.teamwork.com
TEAMWORK_API_KEY=your_teamwork_api_key

# AI Services (optional)
OPENAI_API_KEY=your_openai_key
ANTHROPIC_API_KEY=your_anthropic_key
NEXT_PUBLIC_DEFAULT_AI_PROVIDER=openai
```

4. Run the development server:
```bash
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000) in your browser.

⚠️ **Important:** If you make changes to `.env.local`, you MUST restart the dev server for the changes to take effect.

### Troubleshooting Environment Variables

If you see `POST /undefined/api/auth/login` error:
1. Stop the dev server (Ctrl + C)
2. Verify `.env.local` exists with correct values
3. Restart with `npm run dev`

## Project Structure

```
capm-frontend/
├── app/                    # Next.js App Router
│   ├── (auth)/            # Authentication pages
│   ├── (dashboard)/       # Protected dashboard pages
│   └── api/               # API routes
├── components/            # Reusable UI components
│   ├── ui/               # Shadcn/ui components
│   └── layout/           # Layout components
├── lib/                  # Utilities and stores
│   ├── stores/           # Zustand state stores
│   └── utils/            # Helper functions
└── types/                # TypeScript type definitions
```

## Key Features

### Authentication System
- JWT-based authentication with automatic token refresh
- Protected routes with middleware
- Persistent login sessions
- Secure logout with token invalidation

### Deep Blue Sidebar
- Teamwork.com inspired design
- Collapsible navigation
- Quick add functionality
- User profile management
- Active route highlighting

### AI-Powered Workspace
- Chat interface for AI interaction
- Document generation for:
  - Requirements Documents
  - Technical Architecture
  - Work Breakdown Structure
  - Tasks Lists
- Support for OpenAI GPT-4 and Anthropic Claude
- Document preview and export

### Project Management
- Integration with Teamwork.com API
- Project listing with search and filters
- Detailed project views with tasks and team
- Real-time project data
- Mock data fallback when API unavailable

## API Endpoints

### Authentication (Your Backend)
- `POST /api/auth/login` - User login
- `POST /api/auth/refresh` - Token refresh
- `POST /api/auth/logout` - User logout

### AI Services
- `POST /api/ai/generate-document` - Generate project documents

### Teamwork Integration
- `GET /api/teamwork/projects` - List projects
- `GET /api/teamwork/projects/[id]` - Get project details

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `NEXT_PUBLIC_API_URL` | Your backend API URL | Yes |
| `NEXT_PUBLIC_TEAMWORK_API_URL` | Teamwork.com API URL | No |
| `TEAMWORK_API_KEY` | Teamwork.com API key | No |
| `OPENAI_API_KEY` | OpenAI API key | No |
| `ANTHROPIC_API_KEY` | Anthropic API key | No |
| `NEXT_PUBLIC_DEFAULT_AI_PROVIDER` | Default AI provider (openai/anthropic) | No |

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

### Adding New Features

1. **New Pages:** Add to `app/(dashboard)/`
2. **API Routes:** Add to `app/api/`
3. **Components:** Add to `components/`
4. **State Management:** Add stores to `lib/stores/`
5. **Types:** Add to `types/`

## Deployment

### Vercel (Recommended)
1. Push code to GitHub
2. Connect repository to Vercel
3. Add environment variables in Vercel dashboard
4. Deploy

### Other Platforms
1. Run `npm run build`
2. Deploy the `.next` folder
3. Ensure environment variables are set

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For support and questions, please open an issue in the repository.


