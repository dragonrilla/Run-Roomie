var TrafficManager = pc.createScript('trafficController');

TrafficManager.attributes.add('carTemplate', {
    type: 'asset',
    assetType: 'template',
    title: 'Car Template'
});

TrafficManager.attributes.add('playerEntity_1', { type: 'entity', title: 'Player 1 Entity' });
TrafficManager.attributes.add('playerEntity_2', { type: 'entity', title: 'Player 2 Entity' });
TrafficManager.attributes.add('p1StatsBarEntity', { type: 'entity', title: 'P1 Stats Bar' });
TrafficManager.attributes.add('p2StatsBarEntity', { type: 'entity', title: 'P2 Stats Bar' });

TrafficManager.attributes.add('waypointsRoot', {
    type: 'entity',
    title: 'Waypoints Root'
});

TrafficManager.attributes.add('maxCars', {
    type: 'number',
    default: 25,
    title: 'Max Cars'
});

TrafficManager.attributes.add('minSpawnDelay', {
    type: 'number',
    default: 1.0,
    title: 'Min Spawn Delay'
});

TrafficManager.attributes.add('maxSpawnDelay', {
    type: 'number',
    default: 3.5,
    title: 'Max Spawn Delay'
});

TrafficManager.attributes.add('minSpawnRadius', {
    type: 'number',
    default: 60,
    title: 'Min Spawn Radius'
});

TrafficManager.attributes.add('maxSpawnRadius', {
    type: 'number',
    default: 150,
    title: 'Max Spawn Radius'
});

TrafficManager.attributes.add('despawnRadius', {
    type: 'number',
    default: 180,
    title: 'Despawn Radius'
});

TrafficManager.attributes.add('safeClearance', {
    type: 'number',
    default: 8,
    title: 'Safe Clearance'
});

TrafficManager.prototype.initialize = function () {
    this.allNodes = [];
    this.inactivePool = [];
    this.activeCars = [];

    this.minSpawnRadiusSq = this.minSpawnRadius * this.minSpawnRadius;
    this.maxSpawnRadiusSq = this.maxSpawnRadius * this.maxSpawnRadius;
    this.despawnRadiusSq = this.despawnRadius * this.despawnRadius;
    this.safeClearanceSq = this.safeClearance * this.safeClearance;

    // 1. Collect all spawnable Waypoint entities under waypointsRoot
    var self = this;
    if (this.waypointsRoot) {
        this.waypointsRoot.forEach(function (entity) {
            if (entity.script && entity.script.waypoint && entity.script.waypoint.canSpawnHere) {
                self.allNodes.push(entity);
            }
        });
    }

    // 2. Build the car pool
    if (this.carTemplate && this.carTemplate.resource) {
        for (var i = 0; i < this.maxCars; i++) {
            var car = this.carTemplate.resource.instantiate();
            car.enabled = false;
            this.app.root.addChild(car);
            this.inactivePool.push(car);
        }
    }

    this.spawnTimer = this.getNextSpawnDelay();
};

TrafficManager.prototype.update = function (dt) {
    const hasPlayer = this.playerEntity_1 || this.playerEntity_2 || this.playerEntity;
    if (this.inactivePool.length === 0 || this.allNodes.length === 0 || !hasPlayer) return;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
        this.trySpawnCar();
        this.spawnTimer = this.getNextSpawnDelay();
    }
};

TrafficManager.prototype.trySpawnCar = function () {
    console.log ("trying to spawn something!");
    var refPlayer = this.playerEntity_1 || this.playerEntity_2 || this.playerEntity;
    var playerPos = refPlayer.getPosition();
    var validNodes = [];

    for (var i = 0; i < this.allNodes.length; i++) {
        var node = this.allNodes[i];
        var distSq = node.getPosition().distanceSq(playerPos);

        if (distSq >= this.minSpawnRadiusSq && distSq <= this.maxSpawnRadiusSq) {
            if (this.isSpotClear(node.getPosition())) {
                console.log ("validNodes.push");
                validNodes.push(node);
                console.log (validNodes);
            }
            else {
                console.log ("inside if failed");
            }
        }
        else {
            console.log("outside if failed | actual distance:", Math.sqrt(distSq).toFixed(1));
        }
    }

    if (validNodes.length === 0) 
    {
        console.log ("no valid nodes");
        return;
    }

    var chosenNode = validNodes[Math.floor(Math.random() * validNodes.length)];
    var car = this.inactivePool.pop();
    this.activeCars.push(car);

    car.enabled = true;

    var ctrlScript = car.script ? car.script.vehicleController : null;
    if (!ctrlScript) {
        console.log ("if !ctrlScipt");
        var child = car.findOne(function (node){
            console.log ("desperately trying to find a node");
            return node.script && node.script.vehicleController;
        });

        if (child){
            ctrlScript = child.script.vehicleController;
        }
    }

    if (!ctrlScript) {
        console.log ("checking if !ctrlScipt again\nspawn FAILED. no vehicleController found inside CarTemplate. \n pooping out the cars.");
        car.enabled = false;
        this.activeCars.pop();
        this.inactivePool.push(car);
        return;
    }

    if (ctrlScript.controller && typeof ctrlScript.controller.activate === 'function') {
        console.log ("activating vehicle controller... ");
        ctrlScript.controller.activate(chosenNode, this);
    } else if (typeof ctrlScript.activate === 'function') {
        console.log("activating vehicle controller (direct)...");
        ctrlScript.activate(chosenNode, this);
    } else {
        console.warn("FOUND ctrlScript, but neither ctrlScript.controller.activate nor ctrlScript.activate exists!", ctrlScript);
    }

    console.log("end of the script");
};

TrafficManager.prototype.isSpotClear = function (pos) {
    for (var i = 0; i < this.activeCars.length; i++) {
        if (this.activeCars[i].getPosition().distanceSq(pos) < this.safeClearanceSq) {
            return false;
        }
    }
    return true;
};

TrafficManager.prototype.returnCarToPool = function (car) {
    var idx = this.activeCars.indexOf(car);
    if (idx !== -1) {
        this.activeCars.splice(idx, 1);
        this.inactivePool.push(car);
    }

    console.log ("car returning to pool");
};

TrafficManager.prototype.getNextSpawnDelay = function () {
    return this.minSpawnDelay + Math.random() * (this.maxSpawnDelay - this.minSpawnDelay);
};
