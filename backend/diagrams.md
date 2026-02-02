Entity-Relationship diagram
```mermaid
erDiagram
    USERS {
        int id PK
        varchar email UK
        varchar password_hash
        varchar role "user | admin"
        float rating "seller/user rating"
        timestamp created_at
    }

    CATEGORIES {
        int id PK
        varchar name UK
    }

    AUCTIONS {
        int id PK
        varchar title
        decimal starting_bid
        decimal current_bid
        decimal reserve_price
        timestamp end_time
        varchar status "active | closed | sold"
        int seller_id FK
        int category_id FK
    }

    BIDS {
        int id PK
        decimal amount
        int bidder_id FK
        int auction_id FK
        timestamp created_at
    }

    ORDERS {
        int id PK
        decimal winning_amount
        varchar payment_status
        varchar delivery_status
        int buyer_id FK
        int auction_id FK
    }

    RATINGS {
        int id PK
        int rating "1-5 stars"
        text comment
        int rater_user_id FK
        int rated_user_id FK
    }

    WATCHLIST {
        int id PK
        int user_id FK
        int auction_id FK
        timestamp added_at
    }

    NOTIFICATIONS {
        int id PK
        text message
        boolean is_read
        int user_id FK
    }

    %% Relationships
    USERS ||--o{ AUCTIONS : sells
    USERS ||--o{ BIDS : places
    USERS ||--o{ ORDERS : buys
    USERS ||--o{ WATCHLIST : watches
    USERS ||--o{ NOTIFICATIONS : receives

    %% Ratings (two roles)
    USERS ||--o{ RATINGS : rates
    USERS ||--o{ RATINGS : is_rated

    AUCTIONS ||--o{ BIDS : receives
    AUCTIONS }o--|| ORDERS : may_result_in
    AUCTIONS ||--o{ WATCHLIST : is_watched

    CATEGORIES ||--o{ AUCTIONS : contains

```

Core Bidding Flow
```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant API as Auction API
    participant S as Bid Service
    participant AR as Auction Repo
    participant BR as Bid Repo

    Note over U,API: POST /api/auctions/{id}/bids

    U->>API: Submit bid (amount)
    API->>API: Authenticate user
    API->>S: create_new_bid(auction_id, amount, user_id)

    S->>AR: get_by_id(auction_id)
    AR-->>S: auction

    S->>S: validate active & not expired
    S->>S: validate amount > current_bid

    alt invalid bid
        S-->>API: error 400
        API-->>U: 400 Bad Request
    else valid bid
        S->>AR: update_current_bid(auction_id, amount)
        AR-->>S: ok

        S->>BR: create_new(bid)
        BR-->>S: bid

        S-->>API: bid
        API-->>U: 201 Created (bid)
        Note over S: notify previous high bidder & seller
    end
```
