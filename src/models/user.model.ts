import mongoose from "mongoose";
import crypto from "crypto";
import bcrypt from "bcrypt";
import { validateEmail, validatePassword } from "../utils/validate";

// User schema
const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: [true, "Firstname is required"],
      set: (value: string) => value.charAt(0).toUpperCase() + value.slice(1),
    },
    lastName: {
      type: String,
      required: [true, "Lastname is required"],
      set: (value: string) => value.charAt(0).toUpperCase() + value.slice(1),
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      validate: validateEmail,
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      select: false,
      validate: validatePassword,
    },
    photo: {
      type: String,
      default: "",
    },
    active: {
      type: Boolean,
      default: true,
    },
    verified: {
      type: Boolean,
      default: false,
    },
    passwordChangedAt: {
      type: Date,
      select: false,
    },
    token: {
      type: {
        expires: {
          type: Date,
          required: true,
        },
        value: {
          type: String,
          required: true,
        },
      },
      select: false,
    },
  },
  {
    methods: {
      // Verify password
      async verifyPassword(password: string, dbPassword: string) {
        return await bcrypt.compare(password, dbPassword);
      },

      // Generate token
      createToken() {
        // Create token
        const token = crypto.randomBytes(32).toString("hex");

        // Update token field
        this.token = {
          expires: new Date(Date.now() + 15 * 60 * 1000),
          value: crypto.createHash("sha256").update(token).digest("hex"),
        };

        // Return token
        return token;
      },

      // Check if password was changed after token was issued
      changedPasswordAfter(tokenTimestamp: number) {
        // Check for field
        if (this.passwordChangedAt) {
          // Get timestamp when password was changed
          const changedTimestamp = parseInt(
            (this.passwordChangedAt.getTime() / 1000).toString(),
            10
          );

          // Compare values
          return tokenTimestamp < changedTimestamp;
        }

        return false;
      },
    },
    timestamps: true,
  }
);

// Encrypt password on save
userSchema.pre("save", async function (next) {
  // Check if password field was modified
  if (!this.isModified("password")) return next();

  // Hash password
  this.password = await bcrypt.hash(this.password, 12);

  // Updating password changed time
  if (!this.isNew) this.passwordChangedAt = new Date(Date.now());
  next();
});

// Fetch only active users

// Create user model
const User = mongoose.model("User", userSchema);

export default User;
