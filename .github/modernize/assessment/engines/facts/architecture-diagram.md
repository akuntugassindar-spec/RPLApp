# Architecture Diagram

OptikExpress is a React web application backed by an Express API and a MySQL database. The Midtrans Snap integration is optional; the application currently runs in demo payment mode.

## Application Architecture

<!-- mermaid-checked: no \n, no em-dash/en-dash, no {} in labels, subgraphs are id["label"], arrows are -->|"label"|, all subgraphs closed by end, ids unique -->
```mermaid
flowchart TD
    subgraph ClientLayer["Client Layer"]
        Browser["Web Browser"]
    end
    subgraph FrontendLayer["Frontend Layer"]
        ReactApp["React SPA"]
        ApiClient["Axios API Client"]
    end
    subgraph BackendLayer["Backend Layer"]
        ExpressApi["Express REST API"]
        AuthLayer["Authentication and Role Middleware"]
        Controllers["Application Controllers"]
        MidtransService["Midtrans Payment Service"]
    end
    subgraph DataLayer["Data Layer"]
        MysqlPool["mysql2 Connection Pool"]
        MysqlDb[("MySQL 8")]
    end
    subgraph ExternalLayer["External Services"]
        MidtransSnap["Midtrans Snap API Optional"]
    end

    Browser -->|"renders"| ReactApp
    ReactApp -->|"uses"| ApiClient
    ApiClient -->|"JSON over HTTP"| ExpressApi
    ExpressApi -->|"routes requests"| AuthLayer
    AuthLayer -->|"authorized request"| Controllers
    Controllers -->|"queries and updates"| MysqlPool
    MysqlPool -->|"SQL"| MysqlDb
    Controllers -->|"checkout and status checks"| MidtransService
    MidtransService -->|"HTTPS API requests"| MidtransSnap
    MidtransSnap -.->|"payment notifications"| ExpressApi
```

### Technology Stack Summary

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| Client | Web browser | Current user browser | Runs and displays the application |
| Frontend | React | 18.2.0 | Renders pages and application flows |
| Frontend routing | React Router | 6.22.3 | Client-side page navigation and protected routes |
| Frontend build | Create React App | 5.0.1 | Builds and serves the production frontend bundle |
| Frontend HTTP client | Axios | 1.6.8 | Sends requests to the backend API |
| Backend runtime | Node.js | 24 in Docker; project requires 18 or newer | Runs the API service |
| Backend | Express | 4.19.2 | Exposes REST endpoints and middleware |
| Database client | mysql2 | 3.9.7 | Connects the API to MySQL |
| Database | MySQL | 8.0 in Docker Compose | Persists users, services, payments, couriers, and status history |
| Payment integration | Midtrans Snap | Optional; demo mode is currently active | Provides hosted checkout and payment status verification when configured |

### Data Storage & External Services

MySQL stores the application records. The Express backend accesses it through a mysql2 connection pool. Midtrans Snap is an optional external HTTPS integration used only when configured in Sandbox or production mode; local operation currently uses demo payment mode. No active email service was identified in the application flow.

### Key Architectural Decisions

- The React frontend communicates with the Express REST API using JSON over HTTP.
- Authentication and role checks are applied by backend middleware before protected service operations.
- Payment state is handled server-side; Midtrans notifications are verified against Midtrans before payment records are updated.

## Component Relationships

<!-- mermaid-checked: no \n, no em-dash/en-dash, no {} in labels, subgraphs are id["label"], arrows are -->|"label"|, all subgraphs closed by end, ids unique -->
```mermaid
flowchart LR
    subgraph PresentationLayer["Presentation"]
        cPages["React Pages"]
        cRouteGuard["Private Route Guard"]
        cApiClient["Axios API Client"]
    end
    subgraph ApiLayer["API and Middleware"]
        cExpress["Express Application"]
        cAuthRoutes["Authentication Routes"]
        cServiceRoutes["Service Routes"]
        cPaymentRoutes["Payment Routes"]
        cAuthMiddleware["Authentication and Role Middleware"]
    end
    subgraph BusinessLayer["Business Logic"]
        cAuthController["Authentication Controller"]
        cServiceController["Service Controller"]
        cPaymentController["Payment Controller"]
        cMidtrans["Midtrans Service"]
    end
    subgraph DataAccessLayer["Data Access"]
        cPool["mysql2 Pool"]
        cMysql[("MySQL Database")]
    end

    cPages -->|"protected navigation"| cRouteGuard
    cPages -->|"API requests"| cApiClient
    cApiClient -->|"HTTP JSON"| cExpress
    cExpress -->|"mounts"| cAuthRoutes
    cExpress -->|"mounts"| cServiceRoutes
    cExpress -->|"mounts"| cPaymentRoutes
    cAuthRoutes -->|"dispatches"| cAuthController
    cServiceRoutes -->|"checks access"| cAuthMiddleware
    cPaymentRoutes -->|"dispatches"| cPaymentController
    cAuthMiddleware -->|"authorizes"| cServiceController
    cAuthController -->|"reads and writes"| cPool
    cServiceController -->|"reads and writes"| cPool
    cPaymentController -->|"reads and writes"| cPool
    cPaymentController -->|"creates checkout and verifies status"| cMidtrans
    cPool -->|"SQL queries"| cMysql
```

### Component Inventory

| Component | Layer | Type | Responsibility |
|---|---|---|---|
| React Pages | Presentation | React page components | Displays login, service, courier, payment, admin, and history screens |
| Private Route Guard | Presentation | Route guard | Restricts frontend pages by authentication and role |
| Axios API Client | Presentation | HTTP client | Sends API requests and attaches the session token |
| Express Application | API and Middleware | Express application | Configures middleware, health endpoint, API routes, and error handling |
| Authentication Routes | API and Middleware | Express router | Exposes registration, login, and profile endpoints |
| Service Routes | API and Middleware | Express router | Exposes service, status, tracking, and demo payment endpoints |
| Payment Routes | API and Middleware | Express router | Exposes payment configuration and Midtrans notification endpoints |
| Authentication and Role Middleware | API and Middleware | Express middleware | Validates authentication and staff or administrator access |
| Authentication Controller | Business Logic | Controller | Handles registration, login, and current-user profile operations |
| Service Controller | Business Logic | Controller | Handles service orders, status changes, tracking, and demo payment operations |
| Payment Controller | Business Logic | Controller | Creates Midtrans checkout sessions and processes verified notifications |
| Midtrans Service | Business Logic | External API adapter | Selects the configured gateway mode and calls Midtrans Snap APIs |
| mysql2 Pool | Data Access | Connection pool | Manages backend connections and SQL queries |
| MySQL Database | Data Access | Relational database | Persists application records and transaction history |
