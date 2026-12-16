export const statuses = {
    new: '신규',
    confirmed: '확인 완료',
    completed: '처리 완료',
    cancelled: '취소',
};
export const brand = 'ONBEAT';
export const shipping = '배송비는 주문 확인 시 별도로 안내해 드립니다.';
export const won = (n) => n.toLocaleString('ko-KR') + '원';
export const customerFields = {
    name: '받는 분',
    phone: '연락처',
    address: '배송 주소',
    comment: '요청 사항',
};
export function customerErrors(c) {
    const errors = {};
    if (!c.name.trim() || c.name.length > 60)
        errors.name = '받는 분의 이름을 60자 이내로 입력해 주세요.';
    if (!/^\+?[\d ()-]{8,24}$/.test(c.phone.trim()) || !/^\d{8,15}$/.test(c.phone.replace(/\D/g, '')))
        errors.phone = '연락처를 숫자 8~15자리로 입력해 주세요.';
    if (c.address.trim().length < 5 || c.address.length > 300)
        errors.address = '상세 주소를 포함해 5~300자로 입력해 주세요.';
    if (c.comment.length > 500)
        errors.comment = '요청 사항은 500자까지 입력할 수 있어요.';
    return errors;
}
