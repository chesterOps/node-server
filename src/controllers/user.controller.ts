import User from "../models/user.model";
import catchAsync from "../utils/catchAsync";
import { deleteOne, findOne, updateOne } from "../utils/handlerFactory";

export const deleteUser = deleteOne(User);

export const getUser = findOne(User);

export const updateUser = updateOne(User);

export const deactivateProfile = catchAsync(async (_req, res, _next) => {
  // Get user ID
  const userID = res.locals.user._id;

  // Update user status
  await User.findByIdAndUpdate(userID, { active: false });

  // Send response
  res.status(204).json({
    status: "success",
    data: null,
  });
});
