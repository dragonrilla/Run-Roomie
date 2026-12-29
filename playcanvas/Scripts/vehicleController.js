class VehicleController {
    constructor(script) {
        this.script = script;
        this.entity = script.entity;
        this.targetNode = null;
        this.trafficScript = null;
        this.visualComp = null;

        this.currentSpeed = 0;
        this.pauseTimer = 0;
        this._toOtherCar = new pc.Vec3();
        this._forward = new pc.Vec3();

        this.moveSpeed = script.moveSpeed !== undefined ? script.moveSpeed : 5;
        this.turnSpeed = script.turnSpeed !== undefined ? script.turnSpeed : 6;

        this.lastPos = new pc.Vec3();
        this.stuckTimer = 0;
        this._dir = new pc.Vec3();
        this._targetRotation = new pc.Quat();
        this._lookMath = new pc.Mat4();
        this._flipQuat = new pc.Quat().setFromEulerAngles(0, 180, 0);
    }

    /**
     * @param {entity} startNode - The starting position
     * @param {entity} trafficScript - The traffic controller script
     */
    activate (startNode, trafficScript) {
        
        console.log ("VehicleController activated!");
        const vehicle = this.entity;
        this.trafficScript = trafficScript;

        vehicle.enabled = true;

        // Teleports the spawned car to the starting node's position
        const startPos = startNode.getPosition();
        vehicle.setPosition(startNode.getPosition());

        this.currentSpeed = this.moveSpeed;
        this.lastPos.copy(startPos);
        this.stuckTimer = 0;
        this.pauseTimer = 0;

        // Find the next destination to travel to from the starting position (Node)
        if (!this.pickNextNode(startNode)) {
            console.log ("no next node found");
            return;
        }

        // Rotate car to face the tagret nodes
        vehicle.lookAt(this.targetNode.getPosition());
        vehicle.rotateLocal(0, 180, 0); // flip the model so it drives forward instead of backward

        console.log("CAR ACTIVATED AT:", startPos.toString())
    };


    pickNextNode(fromNode){
        const waypointScript = fromNode.script ? fromNode.script.waypoint : null;
        
        // Check if this waypoint is a intersection node
        if (this.targetNode && waypointScript && waypointScript.stopDuration > 0) {
            // sets pause duration to whatever the amt of time u want a car to stop at a junction
            this.pauseTimer = waypointScript.stopDuration;
        }
        
        const nextNode = this.getRandomNextNode(fromNode);

        // if no newDestination, kill the car and exit function
        if (!nextNode) {
            console.log ("this.recycle");
            this.recycle();
            return false;
        }

        // Set vehicle's destination to nextNode
        this.targetNode = nextNode;
        return true;
    }


    getRandomNextNode (node) {
        console.log ("getting next Node.")
        const script = node.script ? node.script.waypoint : null;

        if (!script || !script.nextWaypoints || script.nextWaypoints.length === 0) {
            console.log ("cannot find script")
            return null;
        }
        const index = Math.floor(script.nextWaypoints.length * Math.random());
        return script.nextWaypoints[index];
    }


    updateVehiclePositions(dt) {
        const vehicle = this.entity;

        if (!this.targetNode || !this.trafficScript) return;

        const currentPos = vehicle.getPosition();
        let targetPos = this.targetNode.getPosition();

        // Check despawn distance using whichever player exists (no crash if playerEntity is gone)
        const p1 = this.trafficScript.playerEntity_1;
        const p2 = this.trafficScript.playerEntity_2;
        const refPlayer = p1 || p2 || this.trafficScript.playerEntity;

        if (refPlayer && this.trafficScript.despawnRadiusSq) {
            const playerPos = refPlayer.getPosition();
            if (currentPos.distanceSq(playerPos) > this.trafficScript.despawnRadiusSq) {
                const renderComp = vehicle.findComponent('render');
                const isVisible = renderComp && renderComp.isVisible;

                if (!isVisible) {
                    this.recycle();
                    return;
                }
            }
        }

        // If vehicle is near target node, pick the next node
        if (currentPos.distanceSq(targetPos) < 1.0) {
            if (!this.pickNextNode(this.targetNode)) {
                return;
            }
            targetPos = this.targetNode.getPosition();
        }

        // Move car and check bonk
        this.movingForward(dt);
        vehicle.script.vehicleBonked.bonk.checkPlayerCollision(
            dt,
            currentPos,
            this.trafficScript,
            this.currentSpeed
        );
    }

    movingForward(dt){
        const vehicle = this.entity;
        const currentPos =  vehicle.getPosition();
        const targetPos = this.targetNode.getPosition();

        const moveSpeed = (this.script && typeof this.script.moveSpeed === 'number') ? this.script.moveSpeed : 12;
        let desiredSpeed  = moveSpeed;

        // if we start braking
        if (this.pauseTimer > 0) {
            this.pauseTimer -= dt;  // its like a countdown clock before the car can mvoe again (cuz stop sign, intersection, realism yes)
            desiredSpeed  = 0;  // dont move!
        } 
        // if got car ahead
        else if (this.isCarAhead(currentPos)) {
            desiredSpeed  = 0; // Braking so we don't rear-end the car ahead
        }

        // Smoothly accelerate or brake (8 = braking/acceleration responsiveness)
        const accelRate = desiredSpeed === 0 ? 12 : 6;
        this.currentSpeed = pc.math.lerp(this.currentSpeed, desiredSpeed, Math.min(dt * accelRate, 1));


        // Only steer and move if we aren't completely stopped
        if (this.currentSpeed > 0.05) {
            // Faces the car to the direction of travel
            this._lookMath.setLookAt(currentPos, targetPos, pc.Vec3.UP);
            this._targetRotation.setFromMat4(this._lookMath);   // Quaternion 
            this._targetRotation.mul(this._flipQuat);     // also to flip the model so it drives forward instead of backward

            const currentRotation = vehicle.getRotation();
            currentRotation.slerp(currentRotation, this._targetRotation, Math.min(dt * this.turnSpeed, 1));
            vehicle.setRotation(currentRotation);

            this._dir.sub2(targetPos, currentPos).normalize();
            vehicle.translate(this._dir.mulScalar(this.currentSpeed * dt));
        }
    }


    checkIfStuck(dt){
        //safety check!
        if (!this.entity || !this.trafficScript || !this.targetNode || !this.lastPos || dt <= 0.0001) return;

        const vehicle = this.entity;
        const currentPos =  vehicle.getPosition();
        const actualSpeed = currentPos.distance(this.lastPos) / dt;
        this.lastPos.copy(currentPos);

        const isVisible = this.visualComp && this.visualComp.isVisible;

        if (this.pauseTimer > 0 || this.isCarAhead(currentPos)) {
            this.stuckTimer = 0;
            return;
        }

        if (!isVisible && actualSpeed <= 3.0) {
            this.stuckTimer += dt; 
            if (this.stuckTimer >= 2.0) {
                console.log("Car was actually stuck for 2s -> recycling!");
                this.stuckTimer = 0;
                this.recycle();
            }
        }
        else {
            this.stuckTimer = 0;
        }
    }


    // check if got car in front of current car, if got brake
    isCarAhead(currentPos) {
        //safety check! to stop the dang error that keeps messing with the game
        if (!this.trafficScript || !this.trafficScript.activeCars || !this.targetNode) {
            return false;
        }

        const activeCars = this.trafficScript.activeCars;
        const safeFollowDistSq = 12 * 12; // Stop if another car is within 12 units ahead

        // Direction our car is moving toward targetNode
        this._forward.sub2(this.targetNode.getPosition(), currentPos).normalize();

        for (let i = 0; i < activeCars.length; i++){
            const otherCar = activeCars[i];
            if (otherCar === this.entity) continue;

            const otherPos = otherCar.getPosition();
            const distSq = currentPos.distanceSq(otherPos);
        
            // 1. Check if other car is within safeFollowDistSq (and not at exact 0 distance)
            if (safeFollowDistSq > distSq && distSq > 0.01) {
                // 2. Check if the other car is in fornt of us
                this._toOtherCar.sub2(otherPos, currentPos).normalize();
                const dot = this._forward.dot(this._toOtherCar);

                // dot > 0.85 means within ~30 degrees directly ahead of our front bumper
                if (dot > 0.85) {
                    return true;
                }
            }
        }

        return false;
    }

    
    // If no direction to go (no Nodes), perish the car and exit function, so that car doesn't sit frozen on the road
    recycle() {
        const vehicle = this.entity;
        this.targetNode = null;
        vehicle.enabled = false;    // disables the car to send back to the CarPool
        
        if (this.trafficScript) {
            this.trafficScript.returnCarToPool(vehicle);
        }
    }

}

var VehicleControllerScript = pc.createScript('vehicleController');

VehicleControllerScript.attributes.add('moveSpeed', { type: 'number', default: 12 });
VehicleControllerScript.attributes.add('turnSpeed', { type: 'number', default: 6 });

VehicleControllerScript.prototype.initialize = function () {
    this.targetNode = this.targetNode || null;
    this.trafficScript = this.trafficScript || null;
    this.controller = new VehicleController(this);
};

VehicleControllerScript.prototype.update = function (dt) {
    this.controller.updateVehiclePositions(dt);
    this.controller.checkIfStuck(dt);
};
