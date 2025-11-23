import pkg from "pg";
const { Pool } = pkg;

export function getTenantDB(conf) {
    return new Pool({
        host: conf.host,
        port: conf.port,
        user: conf.user_name,         // FIXED
        password: conf.user_password, // FIXED
        database: conf.gym_database_name
    });
}
