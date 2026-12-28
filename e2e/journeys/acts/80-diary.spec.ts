import { ownerApi } from '../support/device/session.ts';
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
    const near = async () => {
      for (let swipe = 0; swipe < 8; swipe += 1) {
        const gap = await helper('Bold').evaluate((element: Element) => {
          const at = element.getBoundingClientRect().top;
          const height = window.visualViewport!.height;
          return at < 170 ? at - 200 : at > height - 220 ? at - height / 2 : 0;
        });
        if (!gap) return;
        await hand.scroll(gap);
      }
    };

    await journey.step('from the dive page to the diary', async () => {
      await page.goto(`/dive/${DIVE}`);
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
    await journey.step('a reload keeps it', async () => {
      await page.waitForTimeout(600);
      page.once('dialog', (dialog) => void dialog.accept());
      await page.reload();
      await expect(page.getByText(/Unsaved changes from .* were restored/)).toBeVisible();
      await expect(diary).toHaveValue(/one eel/);
    });
    await journey.step('save and read it', async () => {
      await hand.tap(page.getByRole('button', { name: 'Save', exact: true }));
      await expect(page.getByText(`Dive #${DIVE} saved`)).toBeVisible();
      await page.goto(`/dive/${DIVE}`);
      await expect(page.getByText('Two torches, one eel.')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'The dive', exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Edit diary' })).toBeVisible();
      await journey.look('the diary on the dive page');
    });
  },
);
