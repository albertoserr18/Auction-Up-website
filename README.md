# The Auction

Full-stack auction application with real-time collaboration features. An online marketplace where users can buy and sell items through an auction system with real-time bidding, messaging, ratings, and more.

## Features

### Core Features
- **User Authentication**: Secure registration and login with JWT tokens
- **Auction Management**: Create, view, and manage auctions with images and descriptions
- **Real-Time Bidding**: Live bid updates via WebSockets - see bids as they happen
- **Search & Browse**: Search auctions by title and filter by categories
- **User Profiles**: View user profiles, ratings, and auction history
- **Ratings & Reviews**: Rate sellers with 1-5 stars and leave reviews
- **Messaging**: Direct messaging between users
- **Notifications**: Notifications for bids, wins, and messages
- **Orders**: Track order history for won auctions
- **Categories**: Browse auctions by category (Electronics, Jewelry, Shoes, etc.)

### Admin Features
- **User Management**: View all users in the system
- **Auction Moderation**: Delete auctions
- **Rating Moderation**: Delete inappropriate ratings/reviews
- **Category Management**: Create, update, and delete categories

### Technical Features
- **Real-Time Updates**: WebSocket integration for instant updates across all connected clients
- **Responsive Design**: Works on desktop and mobile devices
- **API Documentation**: Auto-generated Swagger/OpenAPI docs

## Requirements

### Backend
- The backend is already deployed on Railway and does not need to be run locally.

### Frontend
- Node.js 18+ and npm

## How to Use the Application

### For Regular Users

#### 1. Getting Started
1. Ensure `.env.local` is configured in the `frontend` directory with `NEXT_PUBLIC_API_URL=https://the-auction-production-2fec.up.railway.app`
2. Start the frontend with `npm install` and `npm run dev`
3. Open `http://localhost:3000` in your browser
4. Click **"Register"** in the top right corner
5. Fill in your name, email, and password to create an account
6. You'll be automatically logged in after registration

#### 2. Browsing Auctions
- **Home Page**: Browse auctions organized by category (Electronics, Jewelry, Shoes, etc.)
- **Search**: Use the search bar in the navbar to search for auctions by title
- **Categories**: Click on category names in the navigation bar to filter auctions
- **Auction Details**: Click on any auction card to view full details

#### 3. Creating an Auction
1. Click on your profile picture/name in the top right → **"Profile"**
2. Scroll to the **"Your Auctions"** section
3. Click **"Create New Auction"**
4. Fill in:
   - **Title**: Name of your item
   - **Description**: Detailed description
   - **Category**: Select from available categories
   - **Location** (optional): Location of the auction 
   - **Starting Bid**: Minimum bid amount
   - **Reserve Price** (optional): Minimum price you'll accept
   - **End Time**: When the auction closes
   - **Images**: Upload one or more images (URLs)
5. Click **"Create Auction"**

#### 4. Placing a Bid
1. Navigate to an auction page
2. Enter your bid amount (must be higher than current bid)
3. Click **"Place Bid"**
4. Other users will see your bid in real-time!

#### 5. Rating Sellers
1. Navigate to a user's profile page
2. Scroll to the **"Reviews"** section
3. Click **"Leave a Review"**
4. Select a star rating (1-5) and optionally leave a comment
5. Click **"Submit Review"**

#### 6. Messaging
1. Click the **Inbox** icon in the navbar
2. Select a conversation or start a new one
3. Send and receive messages with other users

---

### For Admin Users

#### Admin Account Setup

**The application automatically creates a default admin user on first startup:**

- **Email**: `admin@example.com`
- **Password**: `admin123`

You can log in with these credentials on the deployed backend.

#### Admin Capabilities

Once logged in as admin, you have access to additional features:

1. **Delete Any Auction**
   - Navigate to any auction page
   - You'll see a **"Delete (Admin)"** button
   - Click to remove the auction (useful for moderating fraudulent listings)

2. **Delete Any Rating/Review**
   - Navigate to any user's profile page
   - In the Reviews section, you'll see delete buttons (trash icon) next to each review
   - Click to remove inappropriate reviews

3. **View All Users**
   - Use the API endpoint: `GET /api/users` (requires admin authentication)
   - Access via Swagger docs at `https://the-auction-production-2fec.up.railway.app/docs`

4. **Manage Categories**
   - Categories can be managed through the API
   - Admin-only endpoints for creating, updating, and deleting categories

#### Testing Admin Features

1. **Log in as Admin**:
   ```
   Email: admin@example.com
   Password: admin123
   ```

2. **Test Admin Powers**:
   - Create a regular user account and create an auction
   - Log back in as admin
   - Navigate to that auction and verify you can delete it
   - Navigate to that user's profile and verify you can delete their ratings (if any)

3. **API Testing (Swagger)**:
   - Go to `https://the-auction-production-2fec.up.railway.app/docs`
   - Click **"Authorize"** (top right)
   - Log in with admin credentials
   - Try the `GET /api/users` endpoint (admin only)
   - Try category management endpoints (admin only)

---

### First Time Setup (API Testing)

For API testing using Swagger docs at `https://the-auction-production-2fec.up.railway.app/docs`:
1. Click **"Authorize"** button (top right)
2. Fill in:
   - **Username**: Your registered email
   - **Password**: Your password
   - Click **"Authorize"**
3. You can now test all API endpoints directly from the documentation


## Real-Time Collaboration (WebSocket)

The application includes **real-time WebSocket support** so multiple users can see changes instantly:

- ✅ **New auctions** appear immediately for all users
- ✅ **Bid updates** show in real-time on auction pages
- ✅ **No page refresh needed** - updates happen automatically

### How It Works

1. When users open the app, they automatically connect to the WebSocket
2. The frontend listens for events: `auction_created`, `bid_placed`, `auction_updated`
3. When someone creates an auction or places a bid, all connected users see the update

### Testing Real-Time Features

1. Open the app in **two browser windows** (or use incognito mode)
2. In one window, create a new auction → it appears in the other window automatically
3. In one window, place a bid → the bid amount updates in real-time in the other window

> **Note:** The backend is deployed on Railway, so all users will automatically see real-time updates from the shared backend. See `REALTIME_COLLABORATION.md` for detailed documentation.

## Configuration

### Frontend Environment Variables

The frontend uses Next.js environment variables. Create a `.env.local` file in the `frontend` directory:

```env
NEXT_PUBLIC_API_URL=https://the-auction-production-2fec.up.railway.app
```

**Note:** The backend is already deployed on Railway, so you don't need to configure or run it locally.

## Project Structure

```
TheAuction/
  backend/
    src/
      app/
        core/            # settings, db, auth, deps, websocket
        models/          # SQLAlchemy models
        repository/      # DB access layer
        services/        # business logic
        routes/          # feature routers (including websocket)
        api/v1/routes.py # API aggregator
        main.py          # FastAPI app
  frontend/
    src/
      app/              # Next.js pages
      components/       # React components
      hooks/            # Custom hooks (including useWebSocket)
      lib/              # API client and utilities
      contexts/         # React contexts (AuthContext)
    package.json
    .env.local          # Frontend environment variables
  README.md
  REALTIME_COLLABORATION.md  # Detailed WebSocket docs
```
