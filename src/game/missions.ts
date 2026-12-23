export type MissionId = 1 | 2 | 3 | 4 | 5;

export interface QuizOption {
  id: 'A' | 'B' | 'C' | 'D';
  text: string;
  isCorrect: boolean;
  feedbackTitle: string;
  feedbackText: string;
  badEndingType?: 'landslide_hit' | 'edge_collapse' | 'electric_shock';
}

export interface MissionConfig {
  id: MissionId;
  type: 'mcq' | 'essay';
  shortTitle: string;
  locationLabel: string;
  prompt: string;
  options?: QuizOption[];
  correctBanner?: string;
  dialogueSpeaker?: string;
  dialogueText?: string;
  hintChips?: string[];
  fullExplanation?: string;
}

export const HUNG_DIALOGUE_MISSION_2 =
  'Hú hồn luôn bạn ơi! Khối đất đá trên ta-luy dương vừa ập xuống chắn kín cả tuyến đường rồi, bên kia mép đường còn nứt gãy nữa chứ! Sao cứ hễ có bão hay mưa lớn là đường đèo ở Lạng Sơn mình lại hay bị sạt lở chia cắt giao thông dữ vậy bạn? Nguyên nhân do đâu thế?';

export const MISSIONS: MissionConfig[] = [
  {
    id: 1,
    type: 'mcq',
    shortTitle: 'Nhận diện dấu hiệu sạt lở',
    locationLabel: 'Chân vách ta-luy dương · QL4A - Km15',
    prompt:
      'Trên vách ta-luy dương đang có nước bùn phun ra từ khe đất, sỏi nhỏ lăn xuống mặt đường, cây trên đỉnh dốc nghiêng dần và vang lên tiếng đất nứt rắc rắc. Bạn chọn hành động nào an toàn nhất?',
    options: [
      {
        id: 'A',
        text: 'Dừng lại ngay, lùi nhanh ra xa chân ta-luy dương về nơi nền đất chắc chắn, hô cảnh báo người xung quanh và báo người lớn hoặc chính quyền.',
        isCorrect: true,
        feedbackTitle: 'Quyết định cực kỳ chuẩn xác!',
        feedbackText:
          'Bạn đã nhận biết đúng các dấu hiệu tiền sạt lở (nước bùn rỉ mạnh, đá lăn, cây nghiêng, tiếng nứt đất) và di chuyển kịp thời về vùng chốt an toàn trước khi khối đất đá đổ ập xuống chắn đường.',
      },
      {
        id: 'B',
        text: 'Chạy thật nhanh lao qua đoạn dưới vách đất để kịp giờ học trước khi trời mưa to hơn.',
        isCorrect: false,
        badEndingType: 'landslide_hit',
        feedbackTitle: 'Nguy hiểm! Bị cuốn vào khối sạt lở',
        feedbackText:
          'Khi đất đã nứt và sỏi đang lăn, khối trượt có thể đổ ập chỉ trong vài giây với tốc độ rất lớn. Cố chạy qua chân vách là hành động cực kỳ rủi ro.',
      },
      {
        id: 'C',
        text: 'Đứng sát chân vách đất giơ điện thoại quay video làm bằng chứng rồi mới rời đi.',
        isCorrect: false,
        badEndingType: 'landslide_hit',
        feedbackTitle: 'Nguy hiểm! Khoảng cách quá gần',
        feedbackText:
          'Vùng sát chân ta-luy dương là nơi đất đá và cây bật gốc rơi xuống đầu tiên. An toàn tính mạng luôn quan trọng hơn việc quay chụp cảnh thiên tai.',
      },
      {
        id: 'D',
        text: 'Nép vào hốc lõm dưới chân vách đất đá để trú mưa tạm cho đỡ ướt.',
        isCorrect: false,
        badEndingType: 'landslide_hit',
        feedbackTitle: 'Nguy hiểm! Vị trí trú mưa tử thần',
        feedbackText:
          'Hốc lõm chân vách chính là vùng đất yếu đang bị xói hàm ếch và chịu toàn bộ khối lượng đất phía trên. Tuyệt đối không trú mưa dưới ta-luy dương.',
      },
    ],
  },
  {
    id: 2,
    type: 'essay',
    shortTitle: 'Giải thích nguyên nhân với bạn Hùng',
    locationLabel: 'Chốt an toàn đầu đường · Gặp bạn Hùng',
    prompt:
      'Hãy trả lời câu hỏi của bạn Hùng bằng chính lời của bạn để giải thích vì sao đường đèo Lạng Sơn dễ sạt lở khi mưa bão lớn.',
    dialogueSpeaker: 'Bạn Hùng',
    dialogueText: HUNG_DIALOGUE_MISSION_2,
    hintChips: [
      'mưa lớn kéo dài làm đất ngấm nước nặng lên và mất liên kết',
      'địa hình đồi núi dốc cao ở Lạng Sơn và đất đá phong hóa yếu',
      'mất rừng phòng hộ nên thiếu rễ cây sâu giữ đất',
      'xẻ ta-luy mở đường quá dốc và rãnh thoát nước bị tắc',
    ],
    fullExplanation:
      'Sạt lở đường đèo ở Lạng Sơn mùa mưa bão xảy ra do sự kết hợp của 4 nhóm nguyên nhân chính: (1) Mưa lớn kéo dài sau bão hoặc hội tụ gió làm đất thấm nước bão hòa, nặng hơn và mất lực liên kết; (2) Địa hình đồi núi dốc cao cùng lớp đất đá phong hóa yếu dễ trượt khi gặp nước; (3) Suy giảm thảm thực vật, mất rừng phòng hộ rễ sâu giữ đất; và (4) Tác động của con người như xẻ ta-luy mở đường quá dốc, đào bới chân đồi hoặc để rãnh thoát nước bị tắc nghẽn.',
  },
  {
    id: 3,
    type: 'mcq',
    shortTitle: 'Ứng phó điểm chia cắt & mép vực',
    locationLabel: 'Mép ta-luy âm & Hộ lan tôn sóng',
    prompt:
      'Khối đất đá đã chắn hơn nửa đường. Phần mặt đường nhựa còn lại sát mép vực xuất hiện vết nứt dọc dài và hộ lan tôn sóng bị uốn cong, xói hàm ếch. Bạn sẽ xử lý thế nào?',
    options: [
      {
        id: 'A',
        text: 'Thử men theo sát mép hộ lan bị cong để lách qua vì vẫn còn một lối hẹp đủ đi bộ.',
        isCorrect: false,
        badEndingType: 'edge_collapse',
        feedbackTitle: 'Nguy hiểm! Mép ta-luy âm sụp lở hàm ếch',
        feedbackText:
          'Vết nứt dọc dài cho thấy nền đường sát vực đã mất chân đỡ phía dưới. Trọng lượng dù nhỏ cũng có thể làm sập toàn bộ mép đường xuống vực sâu.',
      },
      {
        id: 'B',
        text: 'Trèo lên đống đất bùn vừa sạt để vượt sang bên kia vì chắc đất đã ngừng trượt rồi.',
        isCorrect: false,
        badEndingType: 'landslide_hit',
        feedbackTitle: 'Nguy hiểm! Nguy cơ sạt lở đợt hai',
        feedbackText:
          'Sau đợt trượt đầu tiên, sườn dốc vẫn còn rất mất ổn định và đất bùn nhão dễ sụt lún, lấp người hoặc kéo theo đợt đá lăn mới.',
      },
      {
        id: 'C',
        text: 'Tuyệt đối không trèo qua đống bùn hay đi sát mép nứt; đặt cảnh báo cách xa, quay lại nơi an toàn, báo gia đình và chờ lực lượng chức năng thông tuyến.',
        isCorrect: true,
        feedbackTitle: 'Xử lý đúng quy trình an toàn giao thông!',
        feedbackText:
          'Bạn đã dựng rào chắn phản quang và đèn nháy cảnh báo cách xa vết nứt mép vực, giúp người đi đường tránh được nguy cơ sập hàm ếch và chờ máy xúc xử lý chuyên nghiệp.',
      },
      {
        id: 'D',
        text: 'Dùng tay không kéo thẳng lại thanh hộ lan tôn sóng rồi mới bước sát mép vực quan sát.',
        isCorrect: false,
        badEndingType: 'edge_collapse',
        feedbackTitle: 'Nguy hiểm! Đứng ngay vùng sụt lún',
        feedbackText:
          'Thanh hộ lan bị biến dạng do nền đất trượt kéo theo. Tác động lực lên hộ lan lúc này không an toàn và dễ làm mép vực sụp nhanh hơn.',
      },
    ],
  },
  {
    id: 4,
    type: 'mcq',
    shortTitle: 'Xử lý cột điện nghiêng & nước tràn',
    locationLabel: 'Cuối đoạn đèo · Cột điện nghiêng',
    prompt:
      'Đất trượt đẩy nghiêng một cột điện bê tông bên đường khiến dây điện võng sát xuống vũng nước bùn đang chảy xiết ngang mặt đường. Bạn phải làm gì?',
    options: [
      {
        id: 'A',
        text: 'Dùng cành cây ướt khều dây điện lên cao để mọi người lội qua nhanh.',
        isCorrect: false,
        badEndingType: 'electric_shock',
        feedbackTitle: 'Nguy hiểm chết người! Điện giật lan qua nước & gỗ ướt',
        feedbackText:
          'Gỗ ướt và nước bùn dẫn điện rất mạnh. Chạm hay khều dây điện bị võng khi trời mưa bão có thể gây phóng điện và tử vong ngay lập tức.',
      },
      {
        id: 'B',
        text: 'Đứng cách xa tối thiểu 10m, tuyệt đối không lội qua vùng nước gần dây điện, cảnh báo người đi sau và gọi ngay điện lực, công an xã hoặc 114.',
        isCorrect: true,
        feedbackTitle: 'Phản ứng nhanh và cực kỳ an toàn!',
        feedbackText:
          'Bạn đã khoanh vùng cảnh báo an toàn 10m quanh cột điện nghiêng và vũng nước, ngăn ngừa nguy cơ điện giật do dòng điện rò lan rộng trong nước bùn.',
      },
      {
        id: 'C',
        text: 'Đi ủng cao su rồi bước thật nhanh qua mép vũng nước cách dây điện khoảng 1 mét.',
        isCorrect: false,
        badEndingType: 'electric_shock',
        feedbackTitle: 'Nguy hiểm! Điện áp bước quanh dây điện rò',
        feedbackText:
          'Ủng học sinh không có khả năng cách điện cao áp/hạ áp an toàn trong nước ngập. Dòng điện có thể phóng qua vũng nước gây điện áp bước trong bán kính nhiều mét.',
      },
      {
        id: 'D',
        text: 'Chạy lại gần sát chân cột điện để chụp rõ mã số cột điện gửi cho người lớn.',
        isCorrect: false,
        badEndingType: 'electric_shock',
        feedbackTitle: 'Nguy hiểm! Cột điện có thể đổ tiếp và rò điện',
        feedbackText:
          'Không cần tiến lại gần mới báo được vị trí: bạn chỉ cần mô tả mốc giao thông QL4A - Km15 và hướng đi từ nơi an toàn cách xa ít nhất 10m.',
      },
    ],
  },
  {
    id: 5,
    type: 'mcq',
    shortTitle: 'Giải pháp phòng chống bền vững',
    locationLabel: 'Toàn tuyến ta-luy dương · Tầm nhìn lâu dài',
    prompt:
      'Để giảm thiểu sạt lở lâu dài và bảo vệ các tuyến đường đèo xứ Lạng mỗi mùa mưa bão, giải pháp khoa học nào là bền vững nhất?',
    options: [
      {
        id: 'A',
        text: 'Chặt bớt toàn bộ cây trên đỉnh ta-luy cho đỡ nặng rồi bỏ trống sườn đồi.',
        isCorrect: false,
        badEndingType: 'landslide_hit',
        feedbackTitle: 'Phản tác dụng! Làm đất trượt nhanh hơn',
        feedbackText:
          'Rễ cây rừng đóng vai trò như mạng lưới neo giữ đất và hút nước mưa. Chặt sạch cây sẽ khiến nước mưa xói trực tiếp và làm mất hoàn toàn độ bám của đất.',
      },
      {
        id: 'B',
        text: 'Đổ bê tông bít kín toàn bộ vách đất không chừa bất kỳ lỗ thoát nước nào.',
        isCorrect: false,
        badEndingType: 'landslide_hit',
        feedbackTitle: 'Không bền vững! Tích tụ áp lực nước ngầm',
        feedbackText:
          'Nếu bịt kín không có lỗ thoát nước ngầm, nước mưa thấm từ đỉnh đồi sẽ bị dồn ứ phía sau tường bê tông, tạo áp lực cực lớn đẩy nứt và làm sập cả bức tường.',
      },
      {
        id: 'C',
        text: 'Trồng và bảo vệ rừng phòng hộ rễ sâu trên sườn dốc, xây kè rọ đá có lỗ thoát nước ngầm, khơi thông rãnh dọc đường và lắp hệ thống cảnh báo sớm.',
        isCorrect: true,
        feedbackTitle: 'Tuyệt vời! Giải pháp xanh & kỹ thuật chuẩn xác!',
        feedbackText:
          'Kết hợp giải pháp sinh thái (rừng phòng hộ rễ sâu) và công trình thoát nước thông minh (kè rọ đá có lỗ thoát nước, rãnh dọc thông thoáng, cảnh báo sớm) giúp ổn định bền vững tuyến đèo xứ Lạng!',
      },
      {
        id: 'D',
        text: 'Chỉ cần cắm một biển báo cố định là đủ, không cần gia cố ta-luy hay nạo vét rãnh.',
        isCorrect: false,
        badEndingType: 'landslide_hit',
        feedbackTitle: 'Chưa đủ để bảo vệ tuyến đường lâu dài',
        feedbackText:
          'Biển báo rất cần thiết để cảnh báo tức thời, nhưng nếu không xử lý thoát nước và gia cố mái dốc thì sạt lở vẫn tái diễn gây chia cắt giao thông mỗi mùa bão.',
      },
    ],
  },
];
