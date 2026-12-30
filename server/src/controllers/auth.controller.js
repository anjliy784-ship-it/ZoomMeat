const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User  = require('../models/user.model');

const registerUser = async (req , res) =>{

    try{
        
          const{  name , email , password  } = req.body;

          if(!name || !email || !password){
            return res.status(400).json({message:'all fields are required '});
          }

          const existingUser = await User.findOne({ email  });
          if(existingUser){
            return res.status(409).json({message:'Email is already registered '});

          }

          const salt = await bcrypt.genSalt(10);
          const hashedPassword = await bcrypt.hash(password , salt );

          const user = await User.create({
            name, 
            email,
            password:hashedPassword,

          });

          const token = jwt.sign({ userId: user._id} ,process.env.JWT_SECRET , {expiresIn: '7d' ,

          });


          return res.status(201).json({
            message:'User registered successfully',
            token,
            user:{
              id:user._id,
              name:user.name,
              email:user.email,
              role:user.role,

            },
          });
    }  catch(error){
      return re.status(500).json({message:'Server error', error: error.message});
    }
};

const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. Check that both fields were sent
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    // 2. Find user by email (explicitly ask for password because of select: false)
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // 3. Compare typed password with the hashed password in MongoDB
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // 4. Create a fresh JWT token
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
      expiresIn: '7d',
    });

    // 5. Send back token + safe user info
    return res.status(200).json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

module.exports = { registerUser, loginUser };

