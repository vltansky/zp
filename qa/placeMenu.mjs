// Travel through the same explicit menu actions as players. Wait for the
// dialog close event to restore input before the next movement or menu.
export async function visitPlace(page,view){
  await page.keyboard.press('c')
  await page.locator('#tab-places').click()
  const button=view?page.locator('#views').getByRole('button',{name:view,exact:true}):page.locator('#goHome')
  await button.click()
  await page.waitForFunction(()=>!sim.ui.paused)
}
