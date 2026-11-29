import React, {useState, useEffect, useMemo, useCallback} from 'react';
import {
  StyleSheet,
  Text,
  View,
  useColorScheme,
  StatusBar,
  TouchableOpacity,
  Image,
  Alert,
  FlatList,
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '@navigation/types';
import PoPoAxios from '../../utils/api'; // 실제 axios 인스턴스 경로에 맞게 수정 필요
import {Calendar} from 'react-native-calendars';
import {getCurrentLocale} from '@utils/i18n';
import {getLocalizedField} from '@utils/locale';

// API 타입에 맞게 수정
interface IEquipment {
  uuid: string;
  name: string;
  nameEn?: string | null;
  description: string;
  descriptionEn?: string | null;
  fee: number;
  imageUrl?: string;
  maxMinutes: number;
}

interface IEquipReservation {
  uuid: string;
  booker: {
    name: string;
  };
  equipments: IEquipment[];
  date: string;
  description: string;
  startTime: string;
  endTime: string;
  phone: string;
  status: string;
  title: string;
  createdAt: Date;
}

type EquipmentReservationScreenProps = {
  navigation: NativeStackNavigationProp<
    RootStackParamList,
    'EquipmentReservation'
  >;
};

const tabs = ['dongyeon', 'dormunion'] as const;

// 이모지 제거 함수 (숫자 등 일반 문자는 남기고 이모지만 제거) - 메모이제이션을 위해 컴포넌트 외부로 이동
const removeEmoji = (str: string) => {
  // 이모지 유니코드만 제거, 숫자/한글/영문 등은 남김
  return str.replace(
    /([\u2700-\u27BF]|[\uE000-\uF8FF]|[\uD83C-\uDBFF\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83D[\uDE00-\uDE4F])/g,
    '',
  );
};

const EquipmentReservationScreen = ({
  navigation,
}: EquipmentReservationScreenProps) => {
  const {t} = useTranslation();
  const isDarkMode = useColorScheme() === 'dark';
  const [selectedTab, setSelectedTab] = useState<string>(tabs[0]);
  const [equipmentList, setEquipmentList] = useState<IEquipment[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [reservations, setReservations] = useState<IEquipReservation[]>([]);
  const [isLoadingReservations, setIsLoadingReservations] = useState(false);
  const [showEquipmentModal, setShowEquipmentModal] = useState(false);

  const backgroundStyle = {
    backgroundColor: isDarkMode ? '#121212' : '#fff',
    flex: 1,
  };

  const textColor = isDarkMode ? '#FFFFFF' : '#000000';
  const borderColor = isDarkMode ? '#2C2C2C' : '#E5E7EB';
  const subTextColor = isDarkMode ? '#888888' : '#6B7280';
  const cardBackgroundColor = isDarkMode ? '#1A1A1A' : '#F3F3F3';

  // 달력 마킹을 위한 marked 객체
  const marked = useMemo(
    () => ({
      [selectedDate.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')]: {
        selected: true,
        selectedColor: isDarkMode ? '#ddd' : 'black',
        selectedTextColor: isDarkMode ? 'black' : 'white',
      },
    }),
    [selectedDate, isDarkMode],
  );

  // 최대 날짜 (30일 후)
  const maxDateStr = useMemo(() => {
    const maxDate = new Date();
    maxDate.setDate(maxDate.getDate() + 30);
    return maxDate.toISOString().split('T')[0];
  }, []);

  useEffect(() => {
    const fetchEquipment = async () => {
      setLoading(true);
      try {
        const res = await PoPoAxios.get<IEquipment[]>(
          `equip/owner/${selectedTab}`,
        );
        // 이름순 정렬
        const locale = getCurrentLocale();
        const sorted = res.data.sort((a, b) =>
          getLocalizedField(a, 'name', locale).localeCompare(
            getLocalizedField(b, 'name', locale),
          ),
        );
        setEquipmentList(sorted);
      } catch (e) {
        setEquipmentList([]);
      } finally {
        setLoading(false);
      }
    };
    fetchEquipment();
  }, [selectedTab]);

  // 선택된 날짜의 예약 현황 불러오기
  useEffect(() => {
    if (!selectedDate) return;

    const fetchReservations = async () => {
      setIsLoadingReservations(true);
      try {
        const res = await PoPoAxios.get<IEquipReservation[]>(
          `/reservation-equip?owner=${selectedTab}&date=${selectedDate}`,
        );
        setReservations(res.data);
      } catch (error) {
        console.error('예약 현황을 불러오는데 실패했습니다:', error);
        setReservations([]);
      } finally {
        setIsLoadingReservations(false);
      }
    };

    fetchReservations();
  }, [selectedDate, selectedTab]);

  // 렌더 함수 메모이제이션
  const renderEquipmentItem = useCallback(
    ({item}: {item: IEquipment}) => (
      <View style={styles.equipmentItem}>
        {item.imageUrl ? (
          // Android는 서버 이미지를 원본(최대 4032px) 그대로 디코딩해 스크롤마다 GPU에 다시 올리느라 끊긴다.
          // 표시 크기로 줄여 디코딩한다(iOS는 원래 표시 크기로 디코딩).
          <Image
            source={{uri: item.imageUrl}}
            style={styles.equipmentImage}
            resizeMethod="resize"
          />
        ) : (
          <Image
            source={require('../../../assets/icon/POPO_typography_bg_removed_cropped.png')}
            style={styles.equipmentImage}
          />
        )}
        <View style={styles.equipmentInfo}>
          <Text style={[styles.equipmentName, {color: textColor}]}>
            {removeEmoji(getLocalizedField(item, 'name', getCurrentLocale()))}
          </Text>
          <Text style={[styles.equipmentPrice, {color: subTextColor}]}>
            {t('reservation.equipment.fee', {fee: item.fee.toLocaleString()})}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.detailButton, {backgroundColor: cardBackgroundColor}]}
          onPress={() => {
            Alert.alert(
              t('reservation.equipment.detailTitle'),
              t('reservation.equipment.detailBody', {
                name: removeEmoji(
                  getLocalizedField(item, 'name', getCurrentLocale()),
                ),
                description:
                  getLocalizedField(item, 'description', getCurrentLocale()) ||
                  '-',
                fee: item.fee.toLocaleString(),
                minutes: item.maxMinutes,
              }),
              [{text: t('common.close'), style: 'cancel'}],
            );
          }}>
          <Text style={[styles.detailButtonText, {color: textColor}]}>
            {t('reservation.equipment.details')}
          </Text>
        </TouchableOpacity>
      </View>
    ),
    [textColor, subTextColor, cardBackgroundColor, t],
  );

  // FlatList keyExtractor 메모이제이션
  const keyExtractor = useCallback((item: IEquipment) => item.uuid, []);

  // 달력 날짜 선택 핸들러
  const onDayPress = useCallback((day: any) => {
    const dateStr = day.dateString.replace(/-/g, '');
    setSelectedDate(dateStr);
  }, []);

  // 오늘 날짜를 YYYYMMDD 형식의 문자열로 계산 (컴포넌트 마운트 시 1회)
  const todayStr = useMemo(() => {
    const today = new Date();
    // 월은 0부터 시작함
    return `${today.getFullYear()}${String(today.getMonth() + 1).padStart(
      2,
      '0',
    )}${String(today.getDate()).padStart(2, '0')}`;
  }, []);

  // 선택된 날짜가 과거인지 확인
  const isPastDate = useMemo(() => {
    if (!selectedDate) return false;
    return selectedDate < todayStr;
  }, [selectedDate, todayStr]);

  // 주말 컬러: 토/일 모두 빨강. 선택/비활성 상태는 기존 규칙 유지
  const renderDay = useCallback(
    ({date, state, marking, onPress}: any) => {
      const dayOfWeek = new Date(date.dateString).getDay(); // 0: Sun .. 6: Sat
      const isSunday = dayOfWeek === 0;
      const isSaturday = dayOfWeek === 6;
      const isSelected = Boolean(marking?.selected);

      const selectedBg = isDarkMode ? '#ddd' : 'black';
      const selectedFg = isDarkMode ? 'black' : 'white';
      const disabledColor = isDarkMode ? '#444444' : '#d9e1e8';

      const weekendColor = isSunday || isSaturday ? '#FB5353' : textColor;
      const textColorResolved =
        state === 'disabled'
          ? disabledColor
          : isSelected
          ? selectedFg
          : weekendColor;

      const isAfterMax = date.dateString > maxDateStr;

      return (
        <TouchableOpacity
          disabled={isAfterMax}
          onPress={() => onPress?.(date)}
          accessibilityRole="button"
          testID={`calendar-day-${date.dateString}`}
          style={{
            alignSelf: 'center',
            width: 32,
            height: 32,
            borderRadius: 16,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: isSelected ? selectedBg : 'transparent',
            marginVertical: 6,
          }}>
          <Text style={{color: textColorResolved, fontSize: 16}}>
            {date.day}
          </Text>
        </TouchableOpacity>
      );
    },
    [isDarkMode, textColor, maxDateStr],
  );

  // 시간 포맷팅 함수
  const convertTime = (timeStr: string) => {
    if (timeStr.length === 4) {
      const hours = timeStr.substring(0, 2);
      const minutes = timeStr.substring(2, 4);
      return `${hours}:${minutes}`;
    }
    return timeStr;
  };

  // 상태 색상 변환 함수
  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case '통과':
        return '#4CAF50';
      case '심사중':
        return '#9E9E9E';
      case '거절':
        return '#F44336';
      default:
        return '#9E9E9E';
    }
  };

  // 예약 현황 아이템 렌더링
  const renderReservationItem = useCallback(
    ({item}: {item: IEquipReservation}) => (
      <View
        style={[
          styles.reservationItem,
          {backgroundColor: cardBackgroundColor},
        ]}>
        <View style={styles.reservationTimeContainer}>
          <Text style={[styles.reservationTime, {color: textColor}]}>
            {convertTime(item.startTime)} - {convertTime(item.endTime)}
          </Text>
          <View
            style={[
              styles.statusIndicator,
              {backgroundColor: getStatusColor(item.status)},
            ]}
          />
        </View>
        <View style={styles.reservationDetailContainer}>
          <Text style={[styles.reservationTitle, {color: textColor}]}>
            {item.title}
          </Text>
          <Text style={[styles.reservationUser, {color: subTextColor}]}>
            {t('reservation.booker', {name: item.booker.name})}
          </Text>
          <View style={styles.equipmentTags}>
            {item.equipments.map(e => (
              <View
                key={e.uuid}
                style={[
                  styles.equipmentTag,
                  {backgroundColor: isDarkMode ? '#555' : '#E0E0E0'},
                ]}>
                <Text style={[styles.equipmentTagText, {color: textColor}]}>
                  {getLocalizedField(e, 'name', getCurrentLocale())}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    ),
    [textColor, subTextColor, cardBackgroundColor, isDarkMode, t],
  );

  return (
    <SafeAreaView style={backgroundStyle}>
      <StatusBar
        barStyle={isDarkMode ? 'light-content' : 'dark-content'}
        backgroundColor={backgroundStyle.backgroundColor}
      />
      <View style={[styles.header, {borderBottomColor: borderColor}]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}>
          <Text style={[styles.backButtonText, {color: textColor}]}>
            {t('common.back')}
          </Text>
        </TouchableOpacity>
        <Text style={[styles.headerTitle, {color: textColor}]}>
          {t('reservation.equipment.title')}
        </Text>
        <View style={styles.placeholderButton} />
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}>
        {/* 상단 탭 */}
        <View style={styles.tabContainer}>
          {tabs.map(tab => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, selectedTab === tab && styles.selectedTab]}
              onPress={() => setSelectedTab(tab)}>
              <Text
                style={[
                  styles.tabText,
                  {color: subTextColor},
                  selectedTab === tab && styles.selectedTabText,
                  selectedTab === tab && {color: textColor},
                ]}>
                {t(`reservation.equipment.owners.${tab}`)}
              </Text>
              {selectedTab === tab && (
                <View
                  style={[styles.tabUnderline, {backgroundColor: textColor}]}
                />
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* 장비 보기 버튼 */}
        <View style={styles.equipmentViewButtonContainer}>
          <TouchableOpacity
            style={[
              styles.equipmentViewButton,
              {backgroundColor: cardBackgroundColor},
            ]}
            onPress={() => setShowEquipmentModal(true)}>
            <Text style={[styles.equipmentViewButtonText, {color: textColor}]}>
              {t('reservation.equipment.viewEquipment')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* 달력 섹션 */}
        <View style={styles.calendarContainer}>
          <Calendar
            current={selectedDate.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')}
            firstDay={1}
            hideExtraDays={false}
            disableMonthChange={false}
            disableAllTouchEventsForDisabledDays={false}
            disableAllTouchEventsForInactiveDays={false}
            maxDate={maxDateStr}
            onDayPress={onDayPress}
            markedDates={marked}
            dayComponent={renderDay}
            renderHeader={date => {
              const monthLabel = new Date(
                date.getFullYear(),
                date.getMonth(),
              ).toLocaleDateString(getCurrentLocale(), {
                year: 'numeric',
                month: 'long',
              });
              return (
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: 'bold',
                    margin: 10,
                    color: textColor,
                  }}>
                  {monthLabel}
                </Text>
              );
            }}
            theme={{
              backgroundColor: isDarkMode ? '#121212' : '#ffffff',
              calendarBackground: isDarkMode ? '#121212' : '#ffffff',
              textSectionTitleColor: textColor,
              selectedDayTextColor: '#ffffff',
              todayTextColor: '#ff6868',
              dayTextColor: textColor,
              textDisabledColor: isDarkMode ? '#444444' : '#d9e1e8',
              monthTextColor: textColor,
              textMonthFontWeight: 'bold',
              textDayFontSize: 16,
              textMonthFontSize: 16,
              textDayHeaderFontSize: 14,
              arrowColor: isDarkMode ? 'white' : 'black',
            }}
          />
        </View>

        {/* 선택된 날짜의 예약 현황 */}
        {selectedDate && (
          <View style={styles.reservationsContainer}>
            <Text style={[styles.reservationsTitle, {color: textColor}]}>
              {t('reservation.currentReservations')}
            </Text>
            {isLoadingReservations ? (
              <ActivityIndicator
                style={styles.reservationsLoading}
                color={textColor}
              />
            ) : reservations.length > 0 ? (
              <View>
                {reservations
                  .sort((a, b) => Number(a.startTime) - Number(b.startTime))
                  .map(item => (
                    <View key={item.uuid}>{renderReservationItem({item})}</View>
                  ))}
              </View>
            ) : (
              <Text style={[styles.noReservations, {color: subTextColor}]}>
                {t('reservation.noReservations')}
              </Text>
            )}
          </View>
        )}
      </ScrollView>

      {/* 장비 리스트 모달 */}
      <Modal
        visible={showEquipmentModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEquipmentModal(false)}>
        <View style={styles.modalOverlay}>
          {/* iOS에서 스크롤 제스처와 충돌 방지를 위해 자식(콘텐츠) 위로 올라오지 않게 "먼저" 배치 */}
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setShowEquipmentModal(false)}
            style={StyleSheet.absoluteFill}
          />

          {/* 모달 콘텐츠 */}
          <View
            style={[
              styles.modalContent,
              {backgroundColor: backgroundStyle.backgroundColor},
            ]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, {color: textColor}]}>
                {t('reservation.equipment.listTitle')}
              </Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowEquipmentModal(false)}>
                <Text style={[styles.closeButtonText, {color: textColor}]}>
                  ✕
                </Text>
              </TouchableOpacity>
            </View>

            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={textColor} />
                <Text style={[styles.loadingText, {color: textColor}]}>
                  {t('reservation.equipment.loadingList')}
                </Text>
              </View>
            ) : (
              <FlatList
                data={equipmentList}
                renderItem={renderEquipmentItem}
                keyExtractor={keyExtractor}
                showsVerticalScrollIndicator
                style={{flex: 1}}
                contentContainerStyle={[
                  styles.equipmentList,
                  Platform.OS === 'ios' && {paddingBottom: 20},
                ]}
                removeClippedSubviews={false}
                initialNumToRender={10}
                maxToRenderPerBatch={5}
                windowSize={10}
                bounces={Platform.OS === 'ios'}
              />
            )}
          </View>
        </View>
      </Modal>
      {/* 예약 신청하기 버튼 - 하단 고정 */}
      <View style={styles.reserveButtonWrapper}>
        <TouchableOpacity
          style={[
            styles.reserveButton,
            (!selectedDate || isPastDate) && {opacity: 0.5},
          ]}
          disabled={!selectedDate || isPastDate}
          onPress={() => {
            if (isPastDate) {
              Alert.alert(
                t('reservation.notice'),
                t('reservation.pastDateAlert'),
              );
              return;
            }
            navigation.navigate('EquipmentReservationApply', {
              association: selectedTab,
              selectedDate: selectedDate,
            });
          }}>
          <Text style={styles.reserveButtonText}>
            {!selectedDate
              ? t('reservation.selectDate')
              : isPastDate
              ? t('reservation.pastDateUnavailable')
              : t('reservation.apply')}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  backButton: {
    padding: 8,
  },
  backButtonText: {
    fontSize: 16,
  },
  placeholderButton: {
    width: 40,
  },
  tabContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
    marginBottom: 4,
  },
  tab: {
    marginHorizontal: 16,
    paddingBottom: 8,
    alignItems: 'center',
  },
  selectedTab: {},
  tabText: {
    fontSize: 16,
    fontWeight: '500',
  },
  selectedTabText: {
    fontWeight: 'bold',
  },
  tabUnderline: {
    marginTop: 4,
    height: 2,
    width: '100%',
    borderRadius: 1,
  },
  equipmentViewButtonContainer: {
    marginHorizontal: 20,
    marginBottom: 16,
  },
  equipmentViewButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  equipmentViewButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  equipmentList: {
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  equipmentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    paddingHorizontal: 0,
  },
  equipmentImage: {
    width: 48,
    height: 48,
    borderRadius: 8,
    marginRight: 16,
  },
  equipmentInfo: {
    flex: 1,
  },
  equipmentName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  equipmentPrice: {
    fontSize: 13,
  },
  detailButton: {
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 20,
    alignSelf: 'center',
    marginLeft: 10,
  },
  detailButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  reserveButtonWrapper: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  reserveButton: {
    backgroundColor: '#222',
    borderRadius: 8,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
  },
  reserveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  emptyListText: {
    textAlign: 'center',
    marginTop: 40,
  },
  calendarContainer: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 8,
    padding: 8,
  },
  reservationsContainer: {
    marginHorizontal: 16,
    marginBottom: 16,
  },
  reservationsTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  reservationsLoading: {
    marginTop: 10,
  },
  noReservations: {
    textAlign: 'center',
    marginTop: 10,
    fontSize: 14,
  },
  reservationItem: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  reservationTimeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  reservationTime: {
    fontSize: 14,
    fontWeight: '600',
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  reservationDetailContainer: {
    marginTop: 4,
  },
  reservationTitle: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 2,
  },
  reservationUser: {
    fontSize: 12,
    marginBottom: 4,
  },
  equipmentTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  equipmentTag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
    marginRight: 3,
    marginBottom: 1,
  },
  equipmentTagText: {
    fontSize: 9,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '90%',
    maxHeight: '80%',
    flex: 1,
    borderRadius: 12,
    padding: 20,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: {width: 0, height: 2},
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
      },
      android: {
        elevation: 5,
      },
    }),
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  closeButton: {
    padding: 8,
  },
  closeButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    textAlign: 'center',
  },
});

export default EquipmentReservationScreen;
