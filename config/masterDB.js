import pkg from "pg";
const {Pool} = pkg;

export const masterDB = new Pool({
    host:"localhost",
    port:5432,
    user : "postgres",
    password :"root",
    database: "master"

}

)