# QueueFlow — Real-Time Clinic & Service Centre Live Queue + Appointment Management System

QueueFlow is a full-stack MVC web application built with **Spring Boot 3 (Java 17+)**, **MySQL 8 (InnoDB)**, **Spring Security (JWT)**, **WebSockets (STOMP + SockJS)**, and **React (Vite + Tailwind CSS)**.

It allows clinics and service centres to publish daily time slots and manage live token queues in real time, while customers can browse verified centres, book slots without double-booking, and watch their live queue position & estimated wait time update automatically without refreshing the page.

---

## Project Folder Structure

```text
.
├── queueflow-backend/                  # Spring Boot 3 Monolithic MVC Backend
│   ├── pom.xml
│   └── src/
│       ├── main/
│       │   ├── java/com/queueflow/
│       │   │   ├── config/             # WebSocket (STOMP/SockJS), OpenAPI, Admin Bootstrap
│       │   │   ├── controller/         # REST Controllers (@PreAuthorize, @Valid)
│       │   │   ├── dto/                # Request/Response DTOs (never exposes Entities)
│       │   │   ├── entity/             # JPA Entities (@Version Optimistic Locking)
│       │   │   ├── exception/          # @RestControllerAdvice GlobalExceptionHandler
│       │   │   ├── repository/         # Spring Data JPA Repositories
│       │   │   ├── security/           # Stateless JWT Filter, UserDetailsService, CORS
│       │   │   └── service/            # @Transactional Business Logic + WS Broadcasts
│       │   └── resources/
│       │       └── application.properties
│       └── test/                       # Integration & Concurrency Tests (H2 MySQL mode)
│
├── queueflow-frontend/                 # React + Vite + Tailwind CSS Frontend
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── src/
│       ├── components/                 # Navbar, ProtectedRoute, StatusBadge, Alert, Toasts
│       ├── context/                    # AuthContext, ToastContext
│       ├── hooks/                      # useQueueWebSocket (STOMP + SockJS)
│       ├── pages/                      # Home, Login, Register, Customer, Provider, Admin, LiveTracker
│       └── services/                   # Axios instance (JWT interceptors) + API modules
│
└── README.md
```

---

## Key Features & Architecture Highlights

- **Role-Based Access Control (RBAC):** `CUSTOMER`, `PROVIDER`, and `ADMIN` roles enforced via stateless JWT authentication + `@PreAuthorize`.
- **Concurrency Control (No Double-Booking):** `TimeSlot` uses JPA Optimistic Locking (`@Version`) inside `@Transactional` booking methods. Simultaneous booking attempts on the last slot capacity fail cleanly with `409 Conflict`.
- **Real-Time Live Queue (WebSockets):** STOMP over SockJS (`/ws` -> `/topic/queue/{centreId}`) broadcasts updates automatically whenever a provider calls the next token, marks an appointment completed/no-show, or a customer books/cancels.
- **Global Exception Handling:** `@RestControllerAdvice` returns uniform JSON payloads (`timestamp`, `status`, `error`, `message`, and optional `validationErrors`).
- **Interactive API Docs:** Springdoc OpenAPI / Swagger UI available at `http://localhost:8080/swagger-ui.html`.

---

## Prerequisites

- **Java JDK 17+** (tested with JDK 21)
- **Apache Maven 3.9+** (or IntelliJ IDEA bundled Maven)
- **MySQL 8.0+**
- **Node.js 18+** and **npm 9+**

---

## Step 1: Set Up MySQL 8 Database

1. Start your MySQL 8 server and open MySQL Workbench or the MySQL CLI:
   ```sql
   CREATE DATABASE IF NOT EXISTS queueflow_db
     CHARACTER SET utf8mb4
     COLLATE utf8mb4_unicode_ci;
   ```
2. *(Optional)* Create a dedicated MySQL user instead of using `root`:
   ```sql
   CREATE USER IF NOT EXISTS 'queueflow_user'@'localhost' IDENTIFIED BY 'YourStrongDbPassword!';
   GRANT ALL PRIVILEGES ON queueflow_db.* TO 'queueflow_user'@'localhost';
   FLUSH PRIVILEGES;
   ```
3. Hibernate (`spring.jpa.hibernate.ddl-auto=update`) automatically creates all InnoDB tables (`users`, `service_centres`, `time_slots`, `appointments`) on the first startup.

---

## Step 2: Run the Spring Boot Backend in IntelliJ IDEA

1. Open **IntelliJ IDEA** -> **File -> Open** and select the `queueflow-backend` folder (or open the workspace root and load `queueflow-backend/pom.xml` as a Maven project).
2. Wait for Maven dependencies to download.
3. Open **Run -> Edit Configurations...** -> select `QueueFlowApplication` (create an Application configuration if not present):
   - **Main class:** `com.queueflow.QueueFlowApplication`
   - **JRE:** Java 17 or higher
   - **Working directory:** `.../queueflow-backend`
4. Set **Environment variables** in the Run Configuration (no secrets are hardcoded in `application.properties`):
   ```text
   DB_USERNAME=root
   DB_PASSWORD=your_mysql_password
   JWT_SECRET=ReplaceThisWithAStrongRandomSecretKeyAtLeast32CharsLong!
   ADMIN_EMAIL=admin@queueflow.local
   ADMIN_PASSWORD=AdminStrongPassword123!
   ```
   > **Note:** `JWT_SECRET` must be at least 32 characters (256 bits) long. `ADMIN_EMAIL` and `ADMIN_PASSWORD` automatically seed an `ADMIN` account on startup if it doesn't exist yet.
5. Click **Run** (`QueueFlowApplication`).
   - Backend runs on: `http://localhost:8080`
   - Swagger UI runs on: `http://localhost:8080/swagger-ui.html`

### Alternative: Run Backend via Terminal (PowerShell)
```powershell
cd queueflow-backend
$env:DB_USERNAME="root"
$env:DB_PASSWORD="your_mysql_password"
$env:JWT_SECRET="ReplaceThisWithAStrongRandomSecretKeyAtLeast32CharsLong!"
$env:ADMIN_EMAIL="admin@queueflow.local"
$env:ADMIN_PASSWORD="AdminStrongPassword123!"
mvn spring-boot:run
```

### Run Backend Integration & Concurrency Tests
```powershell
cd queueflow-backend
mvn test
```

---

## Step 3: Run the React (Vite) Frontend

1. Open a new terminal inside `queueflow-frontend`:
   ```powershell
   cd queueflow-frontend
   copy .env.example .env
   npm install
   npm run dev
   ```
2. Open your browser to: `http://localhost:5173`

---

## Step 4: Quick End-to-End Walkthrough

1. **Register a Provider:** Go to `/register`, choose **Clinic / Provider**, and create an account.
2. **Set Up Clinic Profile:** In the Provider Dashboard, fill out clinic details (name, category, address, average service time, open/close hours) and save.
3. **Approve as Admin:** Log in as the Admin account (`ADMIN_EMAIL` / `ADMIN_PASSWORD`) at `/login`, open **Admin Console**, and click **Approve** on the newly registered clinic.
4. **Generate Daily Slots:** Log back in as the Provider, go to **Daily Time Slots**, pick today's date, and click **Generate Slots**.
5. **Book as Customer:** Register/log in as a **Customer**, browse the approved clinic on `/`, pick an available slot, and click **Confirm & Get Token**.
6. **Watch Real-Time WebSocket Updates:**
   - Open the Customer's **Live Queue Tracker** (`/queue/appointment/{id}`) in one browser tab.
   - Open the **Provider Dashboard -> Live Queue Manager** in another browser tab (or incognito window) and click **Call Next Token**.
   - The customer's screen updates immediately via WebSockets (`Currently Serving Token`, `Estimated Wait Time`, and an in-app toast alert when their token is called) with zero page refresh.
