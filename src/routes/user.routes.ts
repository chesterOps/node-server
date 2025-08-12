import express from "express";
import filter from "../middlewares/filter";
import {
  forgotPassword,
  login,
  logout,
  resetPassword,
  signup,
  updatePassword,
  verifyEmail,
} from "../controllers/auth.controller";
import { authorize, protect } from "../middlewares/auth.middleware";
import {
  deactivateProfile,
  deleteUser,
  getUser,
  updateUser,
} from "../controllers/user.controller";
import { setUserID } from "../middlewares/user.middleware";

// User router
const userRouter = express.Router();

userRouter.post("/login", login);

userRouter.post("/signup", signup);

userRouter.post("/logout", logout);

userRouter.patch("/verify-email/:token", verifyEmail);

userRouter.post("/forgot-password", forgotPassword);

userRouter.patch("/reset-password/:token", resetPassword);

userRouter.use(protect);

userRouter.delete("/deactivate-profile", deactivateProfile);

userRouter.patch("/update-password", updatePassword);

userRouter.get("/get-profile", setUserID, getUser);

userRouter.patch(
  "/update-profile",
  setUserID,
  filter(["firstName", "lastName", "photo"]),
  updateUser
);

userRouter.use(authorize(["admin"]));

userRouter
  .route("/:id")
  .get(getUser)
  .delete(deleteUser)
  .patch(filter(["role", "active"]), updateUser);

export default userRouter;
