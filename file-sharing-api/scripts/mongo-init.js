
const replicaSetName = "rs0";

try {
    const status = rs.status();

    if (status.ok === 1) {
        print("MongoDB replica set is already initialized.");
    }
} catch (error) {
    print("Initializing MongoDB replica set...");

    rs.initiate({
        _id: replicaSetName,
        members: [
            {
                _id: 0,
                host: "mongo:27017"
            }
        ]
    });
}
