import { clearStorage, ownerApi } from '../support/device/session.ts';
import { expect, lane, test } from '../support/journey.ts';

const DIVE = 640;

interface Stored {
  body_md: string | null;
  people_ids?: string[];
  people?: { id: string }[];
  [field: string]: unknown;
}

test(
  'write the diary of a dive with the helpers, lose nothing, and read it on the dive page',
  { tag: ['@05-3.10', '@05-3.3'] },
  async ({ device, journey }) => {
    test.setTimeout(240_000);
    const { page, hand } = device;
    const { json } = await ownerApi(lane, 'GET', `/api/v1/admin/dives/${DIVE}`);
    const before = json as Stored;
    const { status } = await ownerApi(lane, 'PUT', `/api/v1/admin/dives/${DIVE}`, {
      ...before,
      people_ids: before.people_ids ?? before.people?.map((person) => person.id) ?? [],
      body_md: '',
    });
    expect(status).toBe(200);
    await device.signIn();
    const diary = page.getByRole('textbox', { name: 'Diary' });
    const helper = (name: string) => page.getByRole('button', { name, exact: true });
    /** Scroll until both rows of helpers stand between the admin bar and the keyboard or the Save bar. */
    const near = async () => {
      for (let swipe = 0; swipe < 8; swipe += 1) {
        const at = await helper('Bold').evaluate((element: Element) => {
          // With the keyboard open Safari counts boxes from the visible part, not from the page.
          const probe = document.createElement('div');
          probe.style.cssText = 'position:fixed;top:0;height:0;width:0';
          document.body.append(probe);
          const top = window.visualViewport!.offsetTop + probe.getBoundingClientRect().top;
          probe.remove();
          return element.getBoundingClientRect().top - top;
        });
        if (at > 215 && at < 325) return;
        // Within what the keyboard leaves free: a swipe that starts on the keys does nothing.
        const by = Math.max(-140, Math.min(140, at - 265));
        if (device.lane === 'ios')
          await hand.drag({ x: 387, y: 200 + by / 2 }, { x: 387, y: 200 - by / 2 });
        else await hand.scroll(by);
        await page.waitForTimeout(400);
      }
    };

    await journey.step('from the dive page to the diary', async () => {
      await page.goto(`/dive/${DIVE}`);
      // What an attempt before this one left unsaved.
      await clearStorage(page);
      await page.getByRole('link', { name: 'Write diary' }).click();
      await expect(diary).toBeVisible();
      await near();
      await journey.look('an empty diary');
    });
    await journey.step('write under two parts, the later one first', async () => {
      // On a phone the parts are a row that slides under the finger.
      const outside = () =>
        helper('+ Next time').evaluate(
          (button: Element) => button.getBoundingClientRect().right > innerWidth,
        );
      for (let swipe = 0; swipe < 4 && (await outside()); swipe += 1) {
        const at = (await helper('Bold').boundingBox())!;
        const row = at.y - at.height / 2;
        await hand.drag({ x: 330, y: row }, { x: 60, y: row });
        await page.waitForTimeout(700);
      }
      await hand.tap(helper('+ Next time'));
      await expect(diary).toHaveValue(/## Next time/);
      // The keyboard came and pushed the parts out of sight.
      await near();
      const back = async () => (await helper('+ The dive').boundingBox())!.x < 0;
      for (let swipe = 0; swipe < 4 && (await back()); swipe += 1) {
        const at = (await helper('Bold').boundingBox())!;
        const row = at.y - at.height / 2;
        await hand.drag({ x: 60, y: row }, { x: 330, y: row });
        await page.waitForTimeout(700);
      }
      await hand.tap(helper('+ The dive'));
      const text = await diary.inputValue();
      expect(text.indexOf('## The dive')).toBeGreaterThanOrEqual(0);
      expect(text.indexOf('## The dive')).toBeLessThan(text.indexOf('## Next time'));
    });
    await journey.step('the facts and a moment', async () => {
      await near();
      await hand.tap(helper('Dive facts'));
      await expect(diary).toHaveValue(/\d m/);
      await near();
      await hand.tap(helper('Moment'));
      await hand.type(page.getByLabel('Minute of the dive'), '12');
      await hand.tap(helper('Add'));
      await expect(diary).toHaveValue(/12/);
      await diary.fill(`${await diary.inputValue()}\n\nTwo torches, one eel.`);
      await journey.look('a written diary');
    });
    await journey.step('the helpers stay in reach in a long diary', async () => {
      const short = await diary.inputValue();
      await diary.fill(`${short}${'\n\nAnother paragraph.'.repeat(30)}`);
      // With the keyboard open Safari moves all that sticks to the top out of sight, the admin bar too.
      await diary.evaluate((element: Element) => (element as HTMLElement).blur());
      await page.waitForTimeout(700);
      await diary.evaluate((element: Element) => element.scrollIntoView({ block: 'end' }));
      await page.waitForTimeout(400);
      const [above, reached] = await helper('Bold').evaluate((element: Element) => {
        const box = element.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        const text = element.closest('.helpers')!.parentElement!.querySelector('textarea')!;
        return [text.getBoundingClientRect().top < 0, element.contains(hit)];
      });
      expect(above, 'the diary began above the screen').toBe(true);
      expect(reached, 'nothing lies over the helpers').toBe(true);
      await journey.look('a long diary', { axe: false });
      await diary.fill(short);
    });
    await journey.step('a reload keeps it', async () => {
      await page.waitForTimeout(600);
      // Only Chrome asks here; the reload of the iPhone's inspector does not.
      if (device.lane === 'chrome') page.once('dialog', (dialog) => void dialog.accept());
      await page.reload();
      await expect(page.getByText(/Unsaved changes from .* were restored/)).toBeVisible();
      await expect(diary).toHaveValue(/one eel/);
    });
    await journey.step('save and read it', async () => {
      await hand.tap(page.getByRole('button', { name: 'Save', exact: true }));
      await expect(page.getByText(`Dive #${DIVE} saved`)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
      await page.goto(`/dive/${DIVE}`);
      await expect(page.getByText('Two torches, one eel.')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'The dive', exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Edit diary' })).toBeVisible();
      await journey.look('the diary on the dive page');
    });
  },
);
