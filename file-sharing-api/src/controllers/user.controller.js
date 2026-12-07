import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { User } from "../models/user.model.js";
import {StorageUsage} from "../models/storageUsage.model.js"
import mongoose from "mongoose";

const registerUser = asyncHandler(async (req,res)=>{
    const {username, email, fullname, password} = req.body

    if(
    [fullname, username,email,password].some((field)=> field?.trim() === "")
    ){
        throw new ApiError(400, "All fields are required")
    }

    // Normalize input
    const normalizedFullname = fullname.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim().toLowerCase();

    const existingUser = await User.findOne({
        $or:[{email : normalizedEmail}, {username : normalizedUsername}]
    })
    if(existingUser) {throw new ApiError(409 ,"User with credentials already exist" )}

    const session = await mongoose.startSession()

    let createdUser;

    try {
        await session.withTransaction(async () => {
            const [user] = await User.create(
                [
                    {
                        fullname: normalizedFullname,
                        email: normalizedEmail,
                        username: normalizedUsername,
                        password
                    }
                ],
                { session }
            );

            await StorageUsage.create(
                [
                    {
                        user: user._id
                    }
                ],
                { session }
            );

            createdUser = user;
        });
    } finally {
        await session.endSession();
    }

    return res.status(201)
    .json(
        new ApiResponse(201,{
            user:{
                _id: createdUser._id,
                username: createdUser.username,
                email: createdUser.email,
                fullname: createdUser.fullname
            }
        },"User Registered sucessfully")
    )
})

export {
    registerUser
}