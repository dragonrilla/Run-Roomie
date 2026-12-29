class VehicleBonk {
    constructor(script) {
        this.script = script;
        this.entity = script.entity;

        this.p1Cooldown = 0;
        this.p2Cooldown = 0;
    
        this._bonkDir = new pc.Vec3();        
    }

    checkPlayerCollision(dt, currentPos, trafficScript, currentSpeed) {
        if (!trafficScript || (!trafficScript.playerEntity_1 && !trafficScript.playerEntity_2)) return;

        // Tick down both cooldowns without returning early
        if (this.p1Cooldown > 0) this.p1Cooldown -= dt;
        if (this.p2Cooldown > 0) this.p2Cooldown -= dt;

        // Only bonk the player if car is moving
        if (currentSpeed < 2.0) return;

        if (trafficScript.playerEntity_1 && this.p1Cooldown <= 0) {
            if (this.checkHit(trafficScript.playerEntity_1, currentPos)) {
                this.p1Cooldown = 1.0;
                this.bonkPlayer(trafficScript.playerEntity_1, currentPos, trafficScript.p1StatsBarEntity, trafficScript.app);
            }
        }

        if (trafficScript.playerEntity_2 && this.p2Cooldown <= 0) {
            if (this.checkHit(trafficScript.playerEntity_2, currentPos)) {
                this.p2Cooldown = 1.0;
                this.bonkPlayer(trafficScript.playerEntity_2, currentPos, trafficScript.p2StatsBarEntity, trafficScript.app);
            }
        }
    }

    checkHit (player, currentPos) {
        const vehicle = this.entity;
        const playerPos = player.getPosition();

        // Calculating the car's hitbox (dynamic for all cars)
        const car_width = (this.script && typeof this.script.carWidth === 'number') ? this.script.carWidth : 1.5;
        const car_length = (this.script && typeof this.script.carLength === 'number') ? this.script.carLength : 4.0;

        //const halfWidth = (car_width * 0.5) + 0.4;
        //const halfLength = (car_length * 0.5) + 0.4;

        this._bonkDir.sub2(playerPos, currentPos);

        const sideDist = Math.abs(this._bonkDir.dot(vehicle.right));
        const frontDist = Math.abs(this._bonkDir.dot(vehicle.forward));
        const heightDist = Math.abs(this._bonkDir.y);

        return sideDist < car_width && frontDist < car_length && heightDist < 2.0;
    }

    bonkPlayer(player, carPos, statsBarEntity, app) {
        console.log("Player gets bonked by a car wheeeeeee");

        const playerPos = player.getPosition();

        // Calculate knockback direction
        this._bonkDir.sub2(playerPos, carPos);
        this._bonkDir.y = 0; // Keep horizontal direction flat first
        if (this._bonkDir.lengthSq() === 0) {
            this._bonkDir.copy(this.entity.forward);
        }
        this._bonkDir.normalize();


        if (player.rigidbody) {
            const playermass = player.rigidbody.mass || 1;
            const knockback = (this.script && typeof this.script.knockback === 'number') ? this.script.knockback : 20;
            const upward = (this.script && typeof this.script.launch === 'number') ? this.script.launch : 12;
            
            const knockbackForce = knockback * playermass;  // Horizontal launch strength
            const upwardPop = upward * playermass;          // Upward launch strength
            player.rigidbody.applyImpulse(
                this._bonkDir.x * knockbackForce,
                upwardPop,
                this._bonkDir.z * knockbackForce
            );
            this._minusProgress(statsBarEntity);
        } 
        // Optional: Fire a global event so your UI/Health script can play a sound or take damage!

        const intensity = Math.min(2.0, Math.max(0.6, (this.script?.launch ?? 12) / 12));
        const pcApp = app || this.script?.app || this.entity?.app || pc.Application.getApplication();
        if (pcApp) {
            pcApp.fire('player:bonked', player, intensity);
        }
    }

    _minusProgress (statsBarEntity) {
        const uiStats = statsBarEntity?.script?.uiStats;
        if (!uiStats || typeof uiStats.setValue !== 'function') return;

        const current = typeof uiStats.value === 'number' ? uiStats.value : 0;
        const next = current - 2.0;
        uiStats.setValue(next);
    }
    
}

var VehicleBonkScript = pc.createScript('vehicleBonked');

VehicleBonkScript.prototype.initialize = function () {
    if (!this.bonk) {
        this.bonk = new VehicleBonk(this);
    }
}

VehicleBonkScript.attributes.add('carWidth', { type: 'number', default: 1.5, title: "Car Width (x - value)" });
VehicleBonkScript.attributes.add('carLength', { type: 'number', default: 4.0, title: "Car Length (z - value)" });
VehicleBonkScript.attributes.add('knockback', { type: 'number', default: 20.0 });
VehicleBonkScript.attributes.add('launch', { type: 'number', default: 12.0, });


VehicleBonkScript.attributes.add('playerEntity_1', { type: 'entity', title: 'Player 1 Entity' });
VehicleBonkScript.attributes.add('playerEntity_2', { type: 'entity', title: 'Player 2 Entity' });
VehicleBonkScript.attributes.add('p1StatsBarEntity', { type: 'entity', title: 'P1 Stats Bar' });
VehicleBonkScript.attributes.add('p2StatsBarEntity', { type: 'entity', title: 'P2 Stats Bar' });
