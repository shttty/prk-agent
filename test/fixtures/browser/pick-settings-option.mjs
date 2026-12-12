export async function pickSettingsOption(page, trigger, value) {
  await trigger.click();
  await page.locator(`.pi-settings-select-dropdown:visible [role="option"]:has([data-option-value="${value}"])`).click();
}
