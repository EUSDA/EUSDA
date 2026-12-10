// const express = require("express");
// const cors = require("cors");
// const helmet = require("helmet");
// const compression = require("compression");
// const morgan = require("morgan");
// const mongoSanitize = require("express-mongo-sanitize");
// const rateLimit = require("express-rate-limit");
// const dotenv = require("dotenv");
// require("dotenv").config();
// const connectdb = require("./config/db");
// const visitor = require("./routes/VisitorRoutes.js");
// const paymentSuccess = require("./routes/payment-success.js");
// const AdminAuth = require("./routes/AdminAuth.js");
// const Uploads = require("./routes/UploadRoute.js");
// const mail = require("./routes/Email.js");
// const joinApplicationsRoute = require('./routes/MinistryJoinRoute.js');
// const joinDeptRoute = require('./routes/DeptJoinRoute.js'); 
// const announcementRoute = require('./routes/AnnouncementsRoute.js'); 
// const galleryRoute = require('./routes/GalleryRoute.js'); 
// const blogRoute = require('./routes/BlogRoutes.js');
// const leaderRoute = require('./routes/LeaderRoute.js');
// const eventRoute = require('./routes/EventRoutes.js');
// const mpesaRoutes = require('./routes/mpesaRoute.js')
// const errorHandler = require("./middleware/Errorhandler.js");
// const http = require("http");
// const socketio = require("socket.io");

// dotenv.config();
// connectdb();

// const app = express();  // Initialize express
// app.set('trust proxy', 1);

// // CORS Configuration
// const allowedOrigins = [
//   "http://localhost:3000", // For development
//   "http://localhost:3001",
//   "http://192.168.101.234:3000", // For local network access
// ];

// app.use(cors({
//   origin: function (origin, callback) {
//     console.log("Origin:", origin); // Log the origin to check the requests
//     if (!origin || allowedOrigins.includes(origin)) {
//       callback(null, true);
//     } else {
//       callback(new Error("Not allowed by CORS"));
//     }
//   },
//   methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
//   allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', '*'],
//   credentials: true, // Allow cookies or credentials if necessary
// }));

// // Middleware
// app.use(express.json({ limit: "10mb" }));
// app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// // app.use(mongoSanitize());
// app.use(helmet());
// app.use(compression());
// app.use(morgan("dev"));

// // Rate Limiting to Prevent Abuse
// app.use(rateLimit({
//   windowMs: 15 * 60 * 1000, // 15 minutes
//   max: 100, // Limit each IP to 100 requests per windowMs
//   message: "Too many requests from this IP, please try again later.",
// }));

// app.use((err, req, res, next) => {
//   console.error(err.stack); // Log full error
//   res.status(500).send({ success: false, message: err.message });
// });


// app.use('/api/joinMinistry', joinApplicationsRoute);
// app.use('/api/joinDepartment', joinDeptRoute); // Join Department route
// app.use('/api/announcements', announcementRoute); // Announcements route
// app.use("/api/gallery", galleryRoute);
// app.use("/api/upload", Uploads); // Image upload route
// app.use('/api/contact', mail); // Contact form route
// app.use("/api/blog", blogRoute); // Blog route
// app.use("/api/leader", leaderRoute);
// app.use("/api/events", eventRoute); // Error handling middleware


// // Routes
// app.use("/api/admin", AdminAuth); // Admin Auth routes
// app.use("/api/visitors", visitor); // Only authenticated users can track visitors
// app.use("/api/payments", paymentSuccess); // Payment routes
// app.use("/api/mpesa", mpesaRoutes); // M-Pesa routes

// // Graceful Shutdown
// process.on("SIGINT", () => {
//   console.log("Shutting down server...");
//   process.exit(0);
// });

// process.on("SIGTERM", () => {
//   console.log("Terminating server...");
//   process.exit(0);
// });

// // Listen on the Defined Port
// const PORT = process.env.PORT || 5000;
// app.listen(PORT, () => {
//   console.log(`Server running on port ${PORT}`);
// });

// server.js
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const morgan = require("morgan");
const mongoSanitize = require("express-mongo-sanitize");
const rateLimit = require("express-rate-limit");
const dotenv = require("dotenv");
const http = require("http");
const socketio = require("socket.io");
const connectdb = require("./config/db");
const Total = require("./models/Total");

dotenv.config();
connectdb();

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);
const io = socketio(server, {
  cors: {
    origin: "*",
  },
});

// Make io globally available (for use in routes like mpesa callback)
app.set("io", io);

// CORS
const allowedOrigins = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://192.168.101.234:3000",
  "https://rainbow-sable-9cb080.netlify.app",
  "https://eusda-1.onrender.com", // Added Render production URL 
  "https://eusda.co.ke", // Production URL
  "https://accounts.eusda.co.ke", //Treasury/accounts dedicated frontend url
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', '*'],
  credentials: true,
}));

// Paystack Webhook route
const paystackWebhook = require('./routes/PaystackWebhookRoute');
app.use('/api/paystack/webhook', express.raw({ type: 'application/json' }), paystackWebhook);
app.use('/api/payments/webhook', express.raw({ type: 'application/json' }), paystackWebhook);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(helmet());
app.use(compression());
app.use(morgan("dev"));
// app.use(mongoSanitize());

app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: "Too many requests from this IP, please try again later.",
  skip: (req) => req.originalUrl.startsWith("/api/trxdata/c2b/"),
}));

// ROUTES
app.use('/api/joinMinistry', require('./routes/MinistryJoinRoute'));
app.use('/api/joinDepartment', require('./routes/DeptJoinRoute'));
app.use('/api/announcements', require('./routes/AnnouncementsRoute'));
app.use("/api/gallery", require('./routes/GalleryRoute'));
app.use("/api/upload", require('./routes/UploadRoute'));
app.use('/api/contact', require('./routes/Email'));
app.use("/api/blog", require('./routes/BlogRoutes'));
app.use("/api/leader", require('./routes/LeaderRoute'));
app.use("/api/events", require('./routes/EventRoutes'));
app.use("/api/admin", require('./routes/AdminAuth'));
app.use("/api/visitors", require('./routes/VisitorRoutes'));
app.use("/api/payments", require('./routes/payment-success'));
app.use("/api/pledges", require('./routes/PledgeRoute')); // Pledge routes
app.use("/api/mpesa", require('./routes/mpesaRoute')); // <-- Ensure this uses `req.app.get("io")`
app.use("/api/subscribe", require('./routes/SubscriptionRoutes')); // Subscription routes
app.use("/api/discussions", require('./routes/DiscussioRoutes')); // Discussion routes
app.use("/api/bs", require('./routes/BsRegRoute')); // Bible Study Registration routes
app.use("/api/register", require('./routes/RegistrationRoute')); // First-Year Registration routes
app.use("/api/ticket-orders", require('./routes/TicketOrderRoute')); // Event Ticket Orders (Phase 1+)
app.use("/api/admin/ticketing", require('./routes/AdminTicketingRoute')); // Admin Ticketing Dashboard (Phase 4)
app.use("/api/trxdata/c2b", rateLimit({
  windowMs: 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
}));
app.use("/api/trxdata", require('./routes/trxdataRoute')); // M-Pesa C2B Treasury transaction routes

// Browser redirect for Paystack callback during local dev / ngrok proxy
app.get("/payment/callback", (req, res) => {
  const reference = req.query.reference || req.query.trxref || "";
  const frontendBase = process.env.FRONTEND_URL || "http://localhost:3000";
  res.redirect(`${frontendBase}/payment/callback?reference=${encodeURIComponent(reference)}`);
});

// Global error handling middleware (ensures all unhandled errors return JSON instead of HTML)
app.use((err, req, res, next) => {
  console.error("Global Error Handler:", err);
  const status = err.status || err.statusCode || (err.name === "MulterError" ? 400 : 500);
  const errorMessage =
    err.message ||
    err.error?.message ||
    (typeof err === "object" ? JSON.stringify(err) : String(err)) ||
    "An unexpected server error occurred.";
  res.status(status).json({ error: errorMessage, message: errorMessage });
});

// SOCKET.IO
// let liveTotal = 0;


io.on("connection", async (socket) => {
  console.log("💡 New client connected");

  try {
    const totals = await Total.find({});
    const initialData = {};
    for (const t of totals) {
      initialData[t.purpose] = t.total;
    }
    socket.emit("initial-total", initialData);
  } catch (err) {
    console.error("Error loading initial totals:", err.message);
    socket.emit("initial-total", {}); // fallback
  }

  socket.on("reset-total", async () => {
    await Total.deleteMany({});
    io.emit("reset-done");
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected");
  });
});


// Graceful Shutdown
process.on("SIGINT", () => {
  console.log("Shutting down server...");
  process.exit(0);
});
process.on("SIGTERM", () => {
  console.log("Terminating server...");
  process.exit(0);
});

// Start the server
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
