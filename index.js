const express = require('express');
const app = express();
const cors = require('cors');
require('dotenv').config();

const { MongoClient, ObjectId } = require ('mongodb');

// middleware
app.use(cors());
app.use(express.static('public'));
app.use(express.urlencoded({extended:false})); 
app.use(express.json());

// add user to database
async function connectAndCreateNewUser (newUser) {
  // connect to db
  const uri = process.env.MONGO_URI;
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const database = client.db('test');
    const users = database.collection('users');
    // insert new user into db
    const result = await users.insertOne({username: newUser});
    return result.insertedId;
  } catch (error) {
    console.error('Error inserting a record: ', error);
  } finally {
    await client.close();
  }
};

// get list of all users
async function connectAndGetAllUsers () {
 // connect to db
  const uri = process.env.MONGO_URI;
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const database = client.db('test');
    const users = database.collection('users');
    // put all _id and username in array
    const arrayOfUsers = await users.find({}, { projection: { _id: 1, username: 1 } }).toArray();
    // return array of users
    return arrayOfUsers;
  } catch (error) {
    console.error('Error getting all users: ', error);
  } finally {
    await client.close();
  }
};

// get user name from id
async function connectAndGetUserName (userId) {
  // connect to db
  const uri = process.env.MONGO_URI;
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const database = client.db('test');
    const users = database.collection('users');
    const query = { _id: new ObjectId(userId) };
    const result = await users.findOne(query);
    return result.username;
  } catch (error) {
    console.error('Error finding user name from _id: ', error);
  } finally {
    await client.close();
  }
};

// add user exercises
async function connectAndAddExercises (userId, userLog) {
  // connect to db
  const uri = process.env.MONGO_URI;
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const database = client.db('test');
    const users = database.collection('users');

    const result = await users.updateOne(
      { _id: new ObjectId(userId) },
      { $push: { log: userLog } }
    );
  } catch (error) {
    console.error('Error adding user exercises: ', error);
  } finally {
    await client.close();
  }
};
   
// get list of all user logs
async function connectAndGetUserLogs (userId) {
  // connect to db
  const uri = process.env.MONGO_URI;
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const database = client.db('test');
    const users = database.collection('users');
    // find  _id
    const document = await users.findOne(
      {_id: new ObjectId(userId)}, 
      { projection: { log: 1, _id: 0 } }
    );
    // return array of logs or null if not found
    return document ? document.log : null;
  } catch (error) {
    console.error('Error getting user logs: ', error);
  } finally {
    await client.close();
  }
};

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/views/index.html')
});

// create new user
app.post('/api/users', async function (req, res) {
  // get data
  const userName = req.body.username;
  // get user id
  if (userName) {
  const userId = await connectAndCreateNewUser(userName);
  res.json({username: userName, _id: userId});
  } else {
    res.json({error: "User name is required."});
  }
});

// get list of all users - return array
app.get('/api/users', async function (req, res) {
  const usersArray = await connectAndGetAllUsers();
  res.json(usersArray);
});

// post with exersise details
app.post('/api/users/:_id/exercises', async function (req, res) {
  const userId = req.params._id;
  const descriptionString = req.body.description;
  const durationMinutes = req.body.duration;
  var dateString = req.body.date;
  // require description and duration
  if (descriptionString && durationMinutes) {
    // if no date - use current date
    if (!dateString) {   
    const date = new Date(); 
    dateString = date.toDateString();
    }
    // get user name from id
    const userName = await connectAndGetUserName(userId);

    // add exercises to db
    const log = {
      description: descriptionString,
      duration: +durationMinutes,
      date: dateString
    };
    await connectAndAddExercises(userId, log);
    // respond with current exersise details
    res.json({_id:userId, username: userName, description: descriptionString, duration: +durationMinutes, date: dateString});
  } else {
    res.json({error: 'Description and duration of exercises are required.'});
  }
});

// get user logs
app.get('/api/users/:_id/logs', async function (req, res) {
  const userId = req.params._id;
  // Access query parameters
  const { from, to, limit } = req.query;

  // get user name from id
  const userName = await connectAndGetUserName(userId);
  // get all user logs
  let log = await connectAndGetUserLogs (userId);

  // if from is present
  if (from) {
    const fromDate = new Date(from);
    if (isNaN(fromDate)) {
      return res.json({error: 'Invalid "from" date. Use yyyy-mm-dd.'});
    };
    log = log.filter(item => new Date(item.date) >= fromDate);
  };

  // if to is present 
  if (to) {
    const toDate = new Date(to);
    if (isNaN(toDate)) {
      return res.json({error: 'Invalid "to" date. Use yyyy-mm-dd.'});
    };
    toDate.setHours(23, 59, 59, 999); // end of day
    log = log.filter(item => new Date(item.date) <= toDate);
  };

  // if limit is present
  if (limit) {
    const limitNum = parseInt(limit, 10);
    if (isNaN(limitNum) || limitNum < 0) {
      return res.json({error: '"limit" must be a positive integer.'});
    }
    log = log.slice(0, limitNum);
  };
  
  //return log array with all remaining user exersises
  res.json({_id: userId, username: userName, count: log.length, log});
  }
);

const listener = app.listen(process.env.PORT || 3000, () => {
  console.log('Your app is listening on port ' + listener.address().port)
})
