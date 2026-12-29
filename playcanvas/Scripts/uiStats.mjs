import { Script, Entity, math } from 'playcanvas';

/**
 * A stat counter: plus and minus buttons change a value shown by a progress bar.
 */
export class UiStats extends Script {
    static scriptName = 'uiStats';

    /**
     * Player ID string (e.g., "p1" or "p2") to match CharacterController.playerId.
     * @attribute
     * @title Player ID
     * @type {string}
     */
    playerId = '';

    /**
     * Optional Player Entity reference if needed for fainting / teleporting.
     * @attribute
     * @title Player Entity
     * @type {Entity}
     */
    playerEntity;

    /**
     * @attribute
     * @title Starting Stats
     * @type {number}
     */
    startingStats = 16;


    initialize() {
        // find our widgets
        this.statsBar = this.entity
        this.progressBar = this.statsBar.findByName('bg-bar');
        this.progressText = this.progressBar.findByName('text');
        this.isSprinting = false;
        this.hasFainted = false;

        // initialize value to 0
        this.setValue(this.startingStats);

        // Debug: Increase value when clicking the stats bar 
        this.statsBar.element?.on('click', () => {
            this.setValue((this.value ?? 0) + 1);
        });

        // Listen for sprint state from CharacterController if playerId is set
        if (this.playerId) {
            this.onSprintState = (isSprinting) => {
                this.isSprinting = Boolean(isSprinting);
            };
            this.app.on(`${this.playerId}:sprint`, this.onSprintState);

            this.on('destroy', () => {
                this.app.off(`${this.playerId}:sprint`, this.onSprintState);
            });
        }

        
    }

    // Sets the stat value
    setValue(value) {
        this.value = math.clamp(value, 0, 20);

        if (this.value > 0) {
            this.hasFainted = false;
        }

        this.progressBar?.script?.progressBar.setProgress(this.value / 20);

        // Broadcast stamina value so MovementController can gate sprinting
        this.app.fire(`${this.playerId}:stamina`, this.value, 20);

        if (this.value <= 0 && !this.hasFainted) {
            this.hasFainted = true;
            this.faint();
        }
    }

    loseStamina(dt) {
        const drainRate = this.isSprinting ? 0.5 : 0.02; // if sprinting, lose more stamina
        this.setValue((this.value ?? 0) - drainRate * dt);
    }

    update(dt) {
        // Only drain if there is stamina left; pause/stop when at 0
        if ((this.value ?? 0) > 0) {
            this.loseStamina(dt);
        }
    }

    faint() {
        if (!this.playerId) return;

        const target = this.playerEntity || this.entity;
        const x = 263.616;
        const y = 57;
        const z = -97.635;

        // play ragdoll fall

        // apprently need to add black overlay on UI so that the fade to black can fade to b

        this.app.fire(`${this.playerId}:fainted`);

        if (target?.rigidbody) {
            target.rigidbody.teleport(x, y, z);
            target.rigidbody.linearVelocity = pc.Vec3.ZERO;
            target.rigidbody.angularVelocity = pc.Vec3.ZERO;
        } else if (target) {
            target.setPosition(x, y, z);
        }

        this.setValue(this.startingStats);
    }
    // stamina bar affects run speed
}