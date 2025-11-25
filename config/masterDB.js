import pkg from "pg";
const {Pool} = pkg;

export const masterDB = new Pool({
    host:"localhost",
    port:5433,
    user : "postgres",
    password :"root",
    database: "master"

}

)