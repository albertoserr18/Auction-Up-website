# The Auction - Frontend

Next.js frontend application for The Auction marketplace.

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm, yarn, pnpm, or bun

### Installation

```bash
# Install dependencies
npm install
# or
yarn install
# or
pnpm install
```

### Environment Variables

Create a `.env.local` file in the frontend directory:

**For local development (backend on same machine):**
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

**For collaboration (backend on another machine):**
```env
NEXT_PUBLIC_API_URL=http://<BACKEND_IP>:8000
```

Replace `<BACKEND_IP>` with the IP address of the machine running the backend.

**Finding the backend machine's IP address:**
- **Windows**: Run `ipconfig` in Command Prompt and look for "IPv4 Address" under your network adapter
- **Mac/Linux**: Run `ifconfig` or `ip addr` in Terminal and look for "inet" address
- Both machines must be on the same network (same WiFi/router)

**Example:** If the backend is running on a machine with IP `192.168.1.100`:
```env
NEXT_PUBLIC_API_URL=http://192.168.1.100:8000
```

### Development

```bash
# Start the development server
npm run dev
# or
yarn dev
# or
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build

```bash
npm run build
npm start
```

## Features

- **Authentication**: Sign up and sign in with JWT tokens
- **Modern UI**: Built with Next.js 16, Tailwind CSS, and Radix UI
- **Type Safety**: Full TypeScript support
- **Form Validation**: React Hook Form with Zod validation
- **Theme Support**: Dark/light mode with next-themes

## Project Structure

```
frontend/
├── src/
│   ├── app/              # Next.js app router pages
│   │   ├── (auth)/       # Authentication pages
│   │   └── ...
│   ├── components/        # React components
│   │   ├── ui/           # UI component library
│   │   └── ...
│   └── lib/              # Utilities and API client
│       └── api.ts         # API client for FastAPI backend
├── public/               # Static assets
└── package.json
```

## API Integration

The frontend uses the API client in `src/lib/api.ts` to communicate with the FastAPI backend. The API client handles:

- JWT token management
- Automatic token injection in requests
- Error handling
- Authentication endpoints

## Collaboration Setup

When working with a team where one person runs the backend and others run the frontend:

1. **Backend person:** Start the backend with Docker:
   ```bash
   docker compose up --build -d
   ```
   The backend will be accessible at `http://<YOUR_IP>:8000`

2. **Frontend person:** 
   - Find the backend machine's IP address (ask the backend person or check network settings)
   - Create/update `.env.local` with:
     ```env
     NEXT_PUBLIC_API_URL=http://<BACKEND_IP>:8000
     ```
   - Start the frontend:
     ```bash
     npm run dev
     ```

3. **Troubleshooting:**
   - Ensure both machines are on the same network
   - Check Windows Firewall allows port 8000 (backend) and 3000 (frontend)
   - Verify backend is accessible by visiting `http://<BACKEND_IP>:8000/docs` in a browser
   - Backend CORS is already configured to allow all origins

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [React Documentation](https://react.dev)
- [Tailwind CSS](https://tailwindcss.com)
