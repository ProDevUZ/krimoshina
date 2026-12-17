// Localize read-only labels only. Category editors and storefront data keep the seller's text.
const categoryNames = new Map([
  ['앨범', 'Albums'], ['포토카드', 'Photocards'], ['응원봉', 'Light sticks'],
  ['인형·키링', 'Plush toys & keyrings'], ['의류', 'Apparel'], ['매거진·포토북', 'Magazines & photobooks'],
  ['폰 액세서리', 'Phone accessories'], ['바이닐 LP', 'Vinyl LPs'], ['시즌그리팅', 'Season’s greetings'],
  ['팬박스', 'Fan boxes'],
])

export function categoryLabel(name: string) {
  return categoryNames.get(name) ?? name
}

// The storefront, offline preview and admin share Korean API responses.
const errors = new Map([
  ['상품 에디션을 확인해 주세요.', 'Use up to 32 characters for the edition.'],
  ['발매일을 확인해 주세요.', 'Enter a valid release date.'],
  ['주문 확인 후 처리할 수 있습니다.', 'Confirm availability before completing an order.'],
  ['아이디 또는 비밀번호를 확인해 주세요.', 'Incorrect username or password.'],
  ['관리자 로그인이 필요합니다.', 'Please sign in to continue.'],
  ['ChatGPT 로그인이 필요합니다.', 'Sign in to ChatGPT to continue.'],
  ['관리자 비밀번호 설정이 필요합니다.', 'Set an admin password first.'],
  ['관리자 계정 설정이 필요합니다.', 'Set up an admin account first.'],
  ['1분 후 다시 시도해 주세요.', 'Try again in one minute.'],
  ['저장 공간이 부족합니다. 이미지 크기를 줄이거나 브라우저 저장 공간을 확보해 주세요.', 'Storage is full. Reduce image sizes or free up browser storage.'],
  ['이미 등록된 카테고리 이름입니다.', 'A category with this name already exists.'],
  ['비어 있는 카테고리만 삭제할 수 있으며 하나 이상 남겨야 합니다.', 'Only empty categories can be deleted. Keep at least one category.'],
  ['카테고리 목록을 새로고침해 주세요.', 'Refresh the category list and try again.'],
  ['카테고리를 찾을 수 없습니다.', 'Category not found.'],
  ['카테고리를 다시 선택해 주세요.', 'Select the category again.'],
  ['카테고리 구성을 확인해 주세요.', 'Check the category list.'],
  ['배너는 최대 12개까지 등록할 수 있습니다.', 'You can add up to 12 banners.'],
  ['배너 이미지를 확인해 주세요.', 'Check the banner image.'],
  ['상품은 배너에 한 번씩만 등록할 수 있습니다.', 'Each product can appear in only one banner.'],
  ['배너 제목을 입력해 주세요.', 'Enter a banner title.'],
  ['스토어 설정을 확인해 주세요.', 'Check the store settings.'],
  ['배송 안내를 입력해 주세요.', 'Enter shipping information.'],
  ['상품을 선택해 주세요.', 'Select a product.'],
  ['상품은 한 번에 하나씩 삭제해 주세요.', 'Delete one product at a time.'],
  ['상품을 찾을 수 없습니다.', 'Product not found.'],
  ['상품 가격을 확인해 주세요.', 'Check the product price.'],
  ['가격을 확인해 주세요.', 'Check the price.'],
  ['판매 설정을 확인해 주세요.', 'Check the availability settings.'],
  ['재고는 0 이상의 정수로 입력해 주세요.', 'Stock must be a whole number of zero or more.'],
  ['최대 재고 수량을 초과합니다.', 'The stock quantity exceeds the limit.'],
  ['판매가 종료된 상품은 주문을 복원할 수 없습니다.', 'This order contains an unavailable product and cannot be restored.'],
  ['주문 처리 상태를 확인해 주세요.', 'Check the order status.'],
  ['주문을 찾을 수 없습니다.', 'Order not found.'],
  ['다른 곳에서 주문 정보가 변경되었습니다. 새로고침해 주세요.', 'This order changed elsewhere. Refresh before saving.'],
  ['재고가 변경되었습니다. 새로고침한 뒤 다시 시도해 주세요.', 'Stock changed. Refresh and try again.'],
  ['주문 또는 재고가 변경되었습니다. 새로고침해 주세요.', 'The order or stock changed. Refresh and try again.'],
  ['중복된 옵션을 삭제해 주세요.', 'Remove duplicate options.'],
  ['옵션은 50개까지 등록할 수 있습니다.', 'Enter up to 50 options.'],
  ['이미지는 1~6장 등록해 주세요.', 'Add between 1 and 6 images.'],
  ['옵션별 표지 이미지를 확인해 주세요.', 'Check the cover for each option.'],
  ['이미지는 5MB 이하로 등록해 주세요.', 'Upload an image up to 5 MB.'],
  ['올바른 JPG, PNG, WebP 파일을 선택해 주세요.', 'Choose a valid JPG, PNG or WebP file.'],
  ['스토어에 등록된 이미지만 사용할 수 있습니다.', 'Choose an image uploaded to this store.'],
  ['등록되지 않은 이미지입니다.', 'Upload this image to the store first.'],
  ['이미지를 찾을 수 없습니다.', 'Image not found.'],
])

export function adminError(status: number, detail: unknown) {
  if (typeof detail === 'string') {
    const message = errors.get(detail)
    if (message) return message
    const stock = detail.match(/^(.+) 재고가 부족합니다\. 수량을 확인해 주세요\.$/)
    if (stock) return 'Not enough stock for ' + stock[1] + '. Check the quantity.'
    const limit = detail.match(/항목은 (\d+)자까지 입력할 수 있습니다\./)
    if (limit) return 'Use up to ' + limit[1] + ' characters in this field.'
  }
  switch (status) {
    case 400: case 422: return 'Check the information you entered and try again.'
    case 401: return 'Please sign in again.'
    case 403: return 'You do not have permission to perform this action.'
    case 404: return 'The requested item was not found.'
    case 409: return 'The data has changed. Refresh and try again.'
    case 413: return 'The upload is too large.'
    case 429: return 'Too many requests. Please try again later.'
    default: return 'Request failed. Please try again.'
  }
}
