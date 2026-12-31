"""Draw one stroke on a simulator with one finger: down, along every point, up."""

import asyncio
import json
import logging
import sys

from idb.common.types import (
    DomainSocketAddress,
    HIDDelay,
    HIDDirection,
    HIDPress,
    HIDTouch,
    Point,
)
from idb.grpc.client import Client

STEP_SECONDS = 0.016


def stroke_events(points: list[list[float]]) -> list:
    """Turn screen points into touch events.

    Parameters
    ----------
    points : list of [x, y]
        The way of the finger in points of the screen.

    Returns
    -------
    list
        Touches down along the way, then the finger lifted at the last point.
    """
    events: list = []
    for x, y in points:
        touch = HIDTouch(point=Point(x=x, y=y))
        events += [HIDPress(action=touch, direction=HIDDirection.DOWN), HIDDelay(STEP_SECONDS)]
    events.append(HIDPress(action=events[-2].action, direction=HIDDirection.UP))
    return events


async def main(socket: str, points: list[list[float]]) -> None:
    """Send the stroke to the companion that listens on ``socket``."""
    address = DomainSocketAddress(path=socket)
    async with Client.build(address=address, logger=logging.getLogger("stroke")) as client:
        await client.send_events(stroke_events(points))


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1], json.loads(sys.argv[2])))
