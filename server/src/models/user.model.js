const mongoose = require('mongoose');
const userSchema = new mongoose.Schema({
    name:{
        type:String,
        required:true,
        trim:true,
    },
    email:{
        type:String,
        requored:true,
        unique:true,
        lowercase:true,
        trim:true,
    },
    password:{
        type:String,
        required:true,
        select:false,
    },
    avatar:{
        type:String,
        default: '',
    },

    role: {
        type: String,
        enum: ['user' , 'admin'],
        defualt:'user',

    },

    refreshToken:{
        type:String,
        select: false,
    },
},
    {
        timestamps:true,
    }
);

const User = mongoose.model('User' , userSchema);

module.exports = User;