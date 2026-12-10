const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const DefaultAdmin = require("./models/Admin");

function createAuthenticateToken({ Admin = null } = {}) {
  return async (req, res, next) => {
    try {
      const token = req.headers["authorization"]?.split(" ")[1];
      if (!token) {
        return res.status(401).json({ message: "No token provided" });
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      const userModel =
        Admin || (mongoose.connection.readyState === 1 ? DefaultAdmin : null);

      if (userModel && decoded?.id) {
        const canQuery = Admin !== null || mongoose.Types.ObjectId.isValid(decoded.id);
        if (canQuery) {
          const account = await userModel.findById(decoded.id);
          if (!account) {
            return res.status(401).json({ message: "Account not found" });
          }
          if (account.isActive === false) {
            return res.status(403).json({ message: "Account is deactivated" });
          }
          req.user = {
            ...decoded,
            id: String(account._id),
            username: account.username,
            role: account.role || "admin",
            mustChangePassword: Boolean(account.mustChangePassword),
          };
          return next();
        }
      }

      req.user = {
        ...decoded,
        role: decoded.role || "admin",
      };
      return next();
    } catch (error) {
      console.error("JWT verification failed:", error.message);

      const message =
        error.name === "TokenExpiredError"
          ? "Token has expired"
          : error.name === "JsonWebTokenError"
          ? "Invalid token"
          : "Token verification failed";

      return res.status(401).json({ message, error: error.message });
    }
  };
}

const defaultAuthenticateToken = createAuthenticateToken();

module.exports = defaultAuthenticateToken;
module.exports.createAuthenticateToken = createAuthenticateToken;
