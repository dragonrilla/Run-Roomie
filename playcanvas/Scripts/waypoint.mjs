import { Script } from 'playcanvas';

export class Waypoint extends Script {
    static scriptName = 'waypoint';

    /**
     * Drag and drop connected waypoint entities here in the Editor
     * @attribute
     * @type {import('playcanvas').Entity[]}
     */
    nextWaypoints = [];

    /**
     * Uncheck this on intersection nodes so cars don't spawn mid-junction
     * @attribute
     * @type {boolean}
     */
    canSpawnHere = true;

    /**
     * @attribute
     * Amount of time the car brakes at a junction
     * @type {number}
     * @default {2.0}
     */
    stopDuration;

    getNextWaypoint() {
        if (!this.nextWaypoints || this.nextWaypoints.length === 0) {
            return null;
        }
        const index = Math.floor(Math.random() * this.nextWaypoints.length);
        return this.nextWaypoints[index];
    }
}
