const express = require("express");
const defaultAuthenticateToken = require("../authToken");
const requireAdmin = require("../middleware/requireAdmin");
const requireSuperAdmin = require("../middleware/requireSuperAdmin");
const defaultAdminUserService = require("../services/adminUserService");

function handleAuthServiceError(res, err, fallbackMessage) {
  const status = err.statusCode || 500;
  return res.status(status).json({
    success: false,
    code: err.code || "SERVER_ERROR",
    message: status >= 500 ? fallbackMessage : err.message,
  });
}

function createAdminAuthRouter({
  userService = defaultAdminUserService,
  authenticateToken = defaultAuthenticateToken,
} = {}) {
  const router = express.Router();

  function getActor(req) {
    return req.user?.username || req.user?.id || "super_admin";
  }

  // Login (admin, treasurer, super_admin)
  router.post("/login", async (req, res) => {
    try {
      const { username, password } = req.body || {};
      const result = await userService.login({ username, password });
      return res.status(200).json(result);
    } catch (err) {
      return handleAuthServiceError(res, err, "Server error");
    }
  });

  // Main-site Admin Dashboard (admin, super_admin)
  router.get("/admin-dashboard", authenticateToken, requireAdmin, async (req, res) => {
    return res.status(200).json({ message: "Welcome to the admin dashboard" });
  });

  // Authenticated user password change (including first-login mustChangePassword flow)
  router.post("/change-password", authenticateToken, async (req, res) => {
    try {
      const { currentPassword, newPassword } = req.body || {};
      const user = await userService.changePassword({
        userId: req.user?.id,
        currentPassword,
        newPassword,
      });
      return res.status(200).json({
        success: true,
        message: "Password updated successfully.",
        user,
      });
    } catch (err) {
      return handleAuthServiceError(res, err, "Failed to change password.");
    }
  });

  // Super-admin-only user management (no public registration for privileged roles)
  router.post("/users", authenticateToken, requireSuperAdmin, async (req, res) => {
    try {
      const { username, password, role, mustChangePassword, note } = req.body || {};
      const user = await userService.createUser({
        username,
        password,
        role,
        mustChangePassword: mustChangePassword !== undefined ? mustChangePassword : true,
        actor: getActor(req),
        note,
      });
      return res.status(201).json({
        success: true,
        message: "User created successfully.",
        user,
      });
    } catch (err) {
      return handleAuthServiceError(res, err, "Failed to create user.");
    }
  });

  router.get("/users", authenticateToken, requireSuperAdmin, async (req, res) => {
    try {
      const { role, isActive } = req.query;
      const users = await userService.listUsers({ role, isActive });
      return res.status(200).json({ users });
    } catch (err) {
      return handleAuthServiceError(res, err, "Failed to list users.");
    }
  });

  router.patch("/users/:id", authenticateToken, requireSuperAdmin, async (req, res) => {
    try {
      const { role, isActive, note } = req.body || {};
      const user = await userService.updateUser(
        req.params.id,
        { role, isActive, note },
        { actor: getActor(req), actorId: req.user?.id }
      );
      return res.status(200).json({
        success: true,
        message: "User updated successfully.",
        user,
      });
    } catch (err) {
      return handleAuthServiceError(res, err, "Failed to update user.");
    }
  });

  router.patch("/users/:id/status", authenticateToken, requireSuperAdmin, async (req, res) => {
    try {
      const { isActive, note } = req.body || {};
      const user = await userService.updateUser(
        req.params.id,
        { isActive, note },
        { actor: getActor(req), actorId: req.user?.id }
      );
      return res.status(200).json({
        success: true,
        message: "User status updated successfully.",
        user,
      });
    } catch (err) {
      return handleAuthServiceError(res, err, "Failed to update user status.");
    }
  });

  router.post(
    "/users/:id/reset-password",
    authenticateToken,
    requireSuperAdmin,
    async (req, res) => {
      try {
        const { newPassword, mustChangePassword, note } = req.body || {};
        const user = await userService.resetPassword(
          req.params.id,
          {
            newPassword,
            mustChangePassword: mustChangePassword !== undefined ? mustChangePassword : true,
            note,
          },
          { actor: getActor(req) }
        );
        return res.status(200).json({
          success: true,
          message: "Password reset successfully.",
          user,
        });
      } catch (err) {
        return handleAuthServiceError(res, err, "Failed to reset password.");
      }
    }
  );

  return router;
}

const defaultRouter = createAdminAuthRouter();
defaultRouter.createAdminAuthRouter = createAdminAuthRouter;

module.exports = defaultRouter;
