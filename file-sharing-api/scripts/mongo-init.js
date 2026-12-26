const replicaSetName = "rs0";

try {
    const status = rs.status();

    if (status.ok === 1) {
        print(`MongoDB replica set "${replicaSetName}" is already initialized.`);
    }
} catch (error) {
    // MongoDB error code 94 means the replica set has not been initialized.
    if (error.code !== 94 && error.codeName !== "NotYetInitialized") {
        throw error;
    }

    print(`Initializing MongoDB replica set "${replicaSetName}"...`);

    const result = rs.initiate({
        _id: replicaSetName,
        members: [
            {
                _id: 0,
                host: "mongo:27017"
            }
        ]
    });

    if (result.ok !== 1) {
        throw new Error(`Replica set initialization failed: ${JSON.stringify(result)}`);
    }

    print("MongoDB replica set initialization command submitted successfully.");
}
