class ObjectGrabController {
    constructor(entity) {
        this.entity = entity;
        /**
        @private
        @type {RigidBodyComponent}
        */
        this.pickupRigidBody;

        /**
        @private
        @type {Entity}
        */
        this.pickupGrabPoint = null;
    }

    /**
    @param {Entity} pickupGrabPoint - Empty Object in front of Camera
    */
    grab(pickupGrabPoint) {
        this.pickupGrabPoint = pickupGrabPoint;
        this.pickupRigidBody.type = pc.BODYTYPE_KINEMATIC;
        this.pickupRigidBody.gravity = false;
        this.pickupRigidBody.entity.collision.enabled = false;

        console.log("Item selected.");
    }

    drop() {
        const rbSystem = this.entity.app?.systems?.rigidbody;
        if (rbSystem && this.pickupGrabPoint) {
            const origin = this.pickupGrabPoint.parent?.getPosition() || this.entity.getPosition();
            const boxPos = this.entity.getPosition();
            const filter = (e) =>
                e !== this.entity &&
                e !== this.pickupGrabPoint.parent &&
                e !== this.pickupGrabPoint.parent?.parent;

            // Rescue check: if a wall sits between the box and the player, pull the box to the player's side
            const hit = rbSystem.raycastFirst(boxPos, origin, { filterCallback: filter });
            if (hit) {
                const safePos = hit.point.clone().add(hit.normal.clone().mulScalar(0.25));
                this.pickupRigidBody.teleport(safePos, this.entity.getRotation());
            }
        }

        this.pickupGrabPoint = null;
        this.pickupRigidBody.type = pc.BODYTYPE_DYNAMIC;
        this.pickupRigidBody.gravity = true;
        this.pickupRigidBody.entity.collision.enabled = true;
        this.pickupRigidBody.linearVelocity.set(0, 0, 0);
        this.pickupRigidBody.angularVelocity.set(0, 0, 0);

        console.log("Item dropped.");
    }

    teleportObject(dt) {
        if (this.pickupGrabPoint != null) {
            const lerpSpeed = 10.0;
            const pickupCurrentPos = this.entity.getPosition();
            const pickupTargetPos = this.pickupGrabPoint.getPosition().clone();

            const rbSystem = this.entity.app?.systems?.rigidbody;
            const rayOrigin = this.pickupGrabPoint.parent
                ? this.pickupGrabPoint.parent.getPosition()
                : pickupCurrentPos;

            if (rbSystem) {
                const filter = (entity) =>
                    entity !== this.entity &&
                    entity !== this.pickupGrabPoint.parent &&
                    entity !== this.pickupGrabPoint.parent?.parent;

                // 1. Clamp grabPoint against walls in front of the player
                const frontHit = rbSystem.raycastFirst(rayOrigin, pickupTargetPos, {
                    filterCallback: filter
                });
                if (frontHit) {
                    pickupTargetPos.copy(frontHit.point).add(frontHit.normal.clone().mulScalar(0.22));
                }

                // 2. If the box itself is already inside/behind a wall, pull it back toward the player
                const backHit = rbSystem.raycastFirst(pickupCurrentPos, rayOrigin, {
                    filterCallback: filter
                });
                if (backHit) {
                    const pullPos = backHit.point.clone().add(backHit.normal.clone().mulScalar(0.25));
                    this.pickupRigidBody.teleport(pullPos, this.entity.getRotation());
                }
            }

            const pickupNewPos = new pc.Vec3().lerp(this.entity.getPosition(), pickupTargetPos, lerpSpeed * dt);
            const currentRot = this.entity.getRotation();
            this.pickupRigidBody.teleport(pickupNewPos, currentRot);
        }
    }
    
}

const ObjectGrabScript = pc.createScript('objectGrabScript');


ObjectGrabScript.prototype.initialize = function () {
    this.controller = new ObjectGrabController(this.entity);

    if (this.entity.rigidbody) {
        this.controller.pickupRigidBody = this.entity.rigidbody;
    } else {
        console.warn("ObjectGrabScript attached to an entity without a Rigidbody!");
    }

    // this.pickupTargetPos = new pc.Vec3();
}

ObjectGrabScript.prototype.update = function (dt) {
    this.controller.teleportObject(dt);
};

