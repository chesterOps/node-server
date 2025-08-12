import cookieConfig from "../config/cookie";
import User from "../models/user.model";
import AppError from "../utils/appError";
import catchAsync from "../utils/catchAsync";
import Email from "../utils/email";
import crypto from "crypto";
import { signToken } from "../utils/token";
import { Request, Response, NextFunction } from "express";

export const login = catchAsync(async (req, res, next) => {
  // Get fields
  const { email, password } = req.body;

  // Check if email and password are empty
  if (!email || !password)
    return next(new AppError("Please provide email and password", 400));

  // Fetch user
  const user = await User.findOne({ email }).select("+password");

  // Verify user
  if (!user || !(await user.verifyPassword(password, user.password)))
    return next(new AppError("Incorrect email or password", 400));

  // Create data object
  const data = user.toObject();

  // Remove unnecessary fields
  const { password: pass, active, __v, token: tk, ...rest } = data;

  // Create token
  const token = signToken({ id: data._id.toString(), role: data.role });

  // Add cookie to response
  res.cookie("token", token, cookieConfig);

  // Send response
  res.status(200).json({
    status: "success",
    message: "Login successful",
    token,
    data: rest,
  });
});

// Logout
export const logout = (_req: Request, res: Response, _next: NextFunction) => {
  // Clear cookie
  res.clearCookie("token");

  // Send response
  res.status(200).json({
    status: "success",
    message: "Logout successful",
  });
};

// Signup
export const signup = catchAsync(async (req, res, next) => {
  // Get fields
  const { password, passwordConfirm, firstName, lastName, email } = req.body;

  // Check if fields are empty
  if (!password || !passwordConfirm || !firstName || !lastName || !email)
    return next(new AppError("All fields are required", 400));

  // Check if passwords match
  if (password !== passwordConfirm)
    return next(new AppError("Passwords do not match", 400));

  // Create user
  const newUser = await User.create({
    password,
    firstName,
    lastName,
    email,
  });

  try {
    // Create verification token
    const verificationToken = newUser.createToken();

    // Send email verification
    await new Email({
      url: `http://localhost:${
        process.env.PORT || 3000
      }/verify-email/${verificationToken}`,
      to: email,
    }).sendVerifyEmail();
  } catch (err) {
    console.log(err);
    // Update token field
    newUser.token = undefined;
  } finally {
    // Save user
    await newUser.save({ validateBeforeSave: false });
  }

  // Create data object
  const data = newUser.toObject();

  // Remove unnecessary fields
  const { password: pass, active, token: tk, __v, ...rest } = data;

  // Create token
  const token = signToken({ id: data._id.toString(), role: data.role });

  // Add cookie to response
  res.cookie("token", token, cookieConfig);

  // Send response
  res.status(201).json({
    status: "success",
    message: "User registration successful",
    token,
    data: rest,
  });
});

// Verify email
export const verifyEmail = catchAsync(async (req, res, next) => {
  // Get hashed token
  const hashedToken = crypto
    .createHash("sha256")
    .update(req.params.token)
    .digest("hex");

  // Fetch user using token
  const user = await User.findOne({
    "token.value": hashedToken,
    "token.expires": { $gt: Date.now() },
  });

  // Send error if token is invalid
  if (!user) return next(new AppError("Token is invalid", 400));

  // Update verified field
  user.verified = true;
  user.token = undefined;

  // Save user
  await user.save({ validateBeforeSave: false });

  // Send response
  res.status(200).json({
    status: "success",
    message: "Email verified successfully",
  });
});

// Forgot password
export const forgotPassword = catchAsync(async (req, res, next) => {
  // Fetch user
  const user = await User.findOne({ email: req.body.email });

  // Check if user exists
  if (!user) return next(new AppError("Email does not exist", 404));

  try {
    // Generate token
    const resetToken = user.createToken();

    // Update user
    await user.save({ validateBeforeSave: false });

    // Send email
    await new Email({
      url: `http://localhost:${
        process.env.PORT || 3000
      }/reset-password/${resetToken}`,
      to: user.email,
    }).sendPasswordReset();
  } catch (err: any) {
    // Update fields
    user.token = undefined;

    // Save user
    await user.save({ validateBeforeSave: false });

    // Return error
    return next(new AppError(err.message, 500));
  }

  // Send response
  res.status(200).json({
    status: "success",
    message: "Please check your email",
  });
});

// Reset password
export const resetPassword = catchAsync(async (req, res, next) => {
  // Get hashed token
  const hashedToken = crypto
    .createHash("sha256")
    .update(req.params.token)
    .digest("hex");

  // Fetch user using token
  const user = await User.findOne({
    "token.value": hashedToken,
    "token.expires": { $gt: Date.now() },
  });

  // Send error if token is invalid
  if (!user) return next(new AppError("Token is invalid", 400));

  // Get fields
  const { password, passwordConfirm } = req.body;

  // Check if fields are empty
  if (!password || !passwordConfirm)
    return next(new AppError("All fields are required", 400));

  // Confirm password
  if (password !== passwordConfirm)
    return next(new AppError("Passwords do not match", 400));

  // Update fields
  user.password = req.body.password;
  user.token = undefined;

  // Save user
  await user.save();

  // Send response
  res.status(200).json({
    status: "success",
    message: "Password reset successful",
  });
});

// Update password
export const updatePassword = catchAsync(async (req, res, next) => {
  // Fetch user
  const user = await User.findById(res.locals.user._id).select("+password");

  // Check if user was found
  if (!user) return next(new AppError("User does not exist", 404));

  // Check fields
  if (!req.body.passwordCurrent || !req.body.password)
    return next(new AppError("All fields are required", 400));

  // Check if old password is correct
  if (!(await user.verifyPassword(req.body.passwordCurrent, user.password)))
    return next(new AppError("Incorrect old password", 400));

  // Update password
  user.password = req.body.password;

  // Save user
  await user.save();

  // Create token
  const token = signToken({ id: user._id.toString(), role: user.role });

  // Add cookie to response
  res.cookie("token", token, cookieConfig);

  // Send response
  res.status(200).json({
    status: "success",
    message: "Password update successful",
    token,
  });
});
