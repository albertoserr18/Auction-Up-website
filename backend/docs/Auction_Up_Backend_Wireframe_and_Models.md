# 🧱 Backend Wireframe and Models for Full Stack Web Development Project

## Structured Wireframe and Data Model Definitions

---

## 📚 Table of Contents
- [Part 1: Project Overview](#part-1-project-overview)
- [Part 2: API Endpoints](#part-2-define-the-api-endpoints)
  - [Authentication & Users](#authentication--users)
  - [Categories](#categories)
  - [Auctions](#auctions)
  - [Bidding](#bidding)
  - [Watchlist](#watchlist)
  - [Payments & Orders](#payments--orders)
  - [Notifications](#notifications)
  - [Admin](#admin)
- [Part 3: Data Models](#part-3-data-models)
- [Part 4: Database Schema](#part-4-database-schema)
- [Part 5: Additional Considerations](#part-5-additional-considerations)

---

## Part 1: Project Overview

**Project Title:** `Auction Up™`

**Description:**  
Auction Up™ is an online marketplace where users can post items to sell and buy through an auction system. Users log in to view and place bids on listings while others upload items with images, descriptions, and categories.

- Sellers are notified of new bids and whether they meet reserve prices.  
- Buyers receive alerts when they’re outbid, win, or lose.  
- Users can rate sellers on a five-star system and write reviews.

---

## Part 2: Define the API Endpoints

<details>
<summary><b>Authentication & Users</b></summary>

| Endpoint | Method | Description |
|-----------|--------|--------------|
| `/api/auth/register` | POST | Registers a new user |
| `/api/auth/login` | POST | Logs in a user and provides a token |
| `/api/auth/logout` | POST | Logs out the user |
| `/api/users` | GET | Retrieves all users (admin only) |
| `/api/users/{id}` | GET | Retrieves a user’s profile |
| `/api/users/{id}` | PUT | Updates a user’s profile |
| `/api/users/{id}` | DELETE | Deletes a user |
| `/api/users/{id}/rate` | POST | Leaves a rating or review |
| `/api/users/{id}/ratings` | GET | Retrieves all ratings for a user |

</details>

---

<details>
<summary><b>Categories</b></summary>

| Endpoint | Method | Description |
|-----------|--------|--------------|
| `/api/categories` | GET | Retrieves all categories |
| `/api/categories` | POST | Creates a new category (admin only) |
| `/api/categories/{id}` | PUT | Updates category name (admin only) |
| `/api/categories/{id}` | DELETE | Deletes a category (admin only) |

</details>

---

<details>
<summary><b>Auctions</b></summary>

| Endpoint | Method | Description |
|-----------|--------|--------------|
| `/api/auctions` | GET | Retrieves all active auctions |
| `/api/auctions/{id}` | GET | Retrieves a single auction |
| `/api/auctions` | POST | Creates a new auction listing |
| `/api/auctions/{id}` | PUT | Updates auction details (seller only) |
| `/api/auctions/{id}` | DELETE | Deletes auction (seller/admin) |
| `/api/auctions/category/{category}` | GET | Retrieves auctions by category |
| `/api/auctions/search?q=` | GET | Searches auctions by keyword |

</details>

---

<details>
<summary><b>Bidding</b></summary>

| Endpoint | Method | Description |
|-----------|--------|--------------|
| `/api/auctions/{id}/bids` | GET | Retrieves all bids for an auction |
| `/api/auctions/{id}/bids` | POST | Places a new bid |
| `/api/bids/user/{id}` | GET | Retrieves all bids made by a user |
| `/api/auctions/{id}/highest-bid` | GET | Retrieves current highest bid |

</details>

---

<details>
<summary><b>Watchlist</b></summary>

| Endpoint | Method | Description |
|-----------|--------|--------------|
| `/api/watchlist` | GET | Retrieves user’s watchlist |
| `/api/watchlist` | POST | Adds auction to watchlist |
| `/api/watchlist/{auctionId}` | DELETE | Removes auction from watchlist |

</details>

---

<details>
<summary><b>Payments & Orders</b></summary>

| Endpoint | Method | Description |
|-----------|--------|--------------|
| `/api/payments/checkout` | POST | Initiates payment for winning bid |
| `/api/payments/{id}` | GET | Retrieves payment details |
| `/api/payments/refund` | POST | Requests a refund |
| `/api/orders` | GET | Retrieves user’s order history |
| `/api/orders/{id}` | GET | Retrieves details for a specific order |

</details>

---

<details>
<summary><b>Notifications</b></summary>

| Endpoint | Method | Description |
|-----------|--------|--------------|
| `/api/notifications` | GET | Retrieves all notifications |
| `/api/notifications/{id}/read` | PUT | Marks a notification as read |
| `/api/notifications/{id}` | DELETE | Deletes a notification |

</details>

---

<details>
<summary><b>Admin</b></summary>

| Endpoint | Method | Description |
|-----------|--------|--------------|
| `/api/admin/users` | GET | Retrieves all users (admin only) |
| `/api/admin/auctions` | GET | Retrieves all auctions (admin only) |
| `/api/admin/auctions/{id}` | DELETE | Removes fraudulent auction |
| `/api/admin/stats` | GET | Retrieves site-wide analytics |

</details>

---

## Part 3: Data Models

<details>
<summary><b>User Model</b></summary>

```json
{
  "id": "int",
  "name": "string",
  "email": "string",
  "password": "string",
  "role": "user | admin",
  "rating": "float",
  "created_at": "datetime",
  "last_updated_at": "datetime"
}
```
**Relationships:**  
- Has many: Auctions, Bids, Watchlist items, Payments, Notifications, Ratings
</details>

---

<details>
<summary><b>Auction Model</b></summary>

```json
{
  "id": "int",
  "title": "string",
  "description": "text",
  "starting_bid": "decimal",
  "current_bid": "decimal",
  "reserve_price": "decimal",
  "end_time": "datetime",
  "images": ["string"],
  "status": "active | closed | sold",
  "created_at": "datetime",
  "last_updated_at": "datetime"
}
```
**Relationships:**  
- Belongs to: User, Category  
- Has many: Bids, Watchlist entries  
- Has one: Payment/Order
</details>

---

## Part 4: Database Schema

```sql
CREATE TABLE Users (...);
CREATE TABLE Auctions (...);
CREATE TABLE Bids (...);
CREATE TABLE Categories (...);
CREATE TABLE Watchlist (...);
CREATE TABLE Payments (...);
CREATE TABLE Notifications (...);
CREATE TABLE Ratings (...);
```

---

## Part 5: Additional Considerations

### 🧩 Authentication
- Uses **JWT (JSON Web Token)** for stateless authentication.

### ⚙️ Middleware
- HTTP logging for requests/responses.

### 🚨 Error Handling
```json
{ "success": false, "message": "Error description" }
```

### 🧪 Testing
- Uses **Postman** to test all endpoints.

---

© *Auction Up™ Backend Design — Kevin Lee, Evan Tardiff, Alberto Serrano*
