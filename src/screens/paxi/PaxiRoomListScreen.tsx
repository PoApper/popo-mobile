import React, {useEffect, useMemo, useState, useCallback, useRef} from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  FlatList,
  TouchableOpacity,
  StatusBar,
  useColorScheme,
  Alert,
  RefreshControl,
  BackHandler,
  ToastAndroid,
  Platform,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useFocusEffect, useScrollToTop} from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {useTranslation} from 'react-i18next';

import {RootStackParamList} from '@navigation/types';
import paxi_api from '@utils/paxi_api';
import api from '@utils/api';
import {getPaxiLocations} from '@utils/locations';
import {RoomDataType} from '@interfaces/paxi';
import DropdownFilter from '@components/room/DropdownFilter';
import {RefreshButton} from '@components/room/RefreshButton';
import RoomFilterDatePicker from '@components/room/RoomFilterDatePicker';
import {RoomListCard} from '@components/room/RoomListCard';
import moment from 'moment';

type PaxiRoomListScreenProps = {
  navigation: NativeStackNavigationProp<RootStackParamList>;
};

const PaxiRoomListScreen = ({navigation}: PaxiRoomListScreenProps) => {
  const {t} = useTranslation();
  const isDarkMode = useColorScheme() === 'dark';
  const backPressCount = useRef(0);
  const listRef = useRef<FlatList>(null);
  useScrollToTop(listRef);

  const [hideFullRoom, setHideFullRoom] = useState(true);
  const [roomData, setRoomData] = useState<RoomDataType[]>([]);
  // 첫 조회가 끝나기 전에는 빈 목록 문구 대신 로딩 표시를 보인다.
  const [hasLoaded, setHasLoaded] = useState(false);
  const [userUuid, setUserUuid] = useState<string>('');
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const [selectedDeparture, setSelectedDeparture] = useState<string | null>('');
  const [selectedArrival, setSelectedArrival] = useState<string | null>('');

  const textColor = isDarkMode ? '#FFFFFF' : '#000000';

  const backgroundStyle = {
    backgroundColor: isDarkMode ? '#121212' : '#fff',
    flex: 1,
  };

  /**
   * 방 목록을 조회해 state에 반영한다.
   *
   * 에러를 자체적으로 처리하지 않고 그대로 throw 하므로,
   * 호출처에서 반드시 try/catch로 감싸 처리해야 한다.
   *
   * @throws 네트워크/서버 오류 시 axios 에러를 그대로 전파
   */
  const getRoomList = async () => {
    const res = await paxi_api.get('/room');
    setRoomData(res.data);
  };

  const filteredRoomData = useMemo(() => {
    const optionIds: string[] = getPaxiLocations().map(o => o.id);
    const isOther = (v: string | null) => v === '__other__';

    return roomData
      .filter(room => {
        if (!selectedDeparture) return true;
        if (isOther(selectedDeparture)) {
          return !optionIds.includes(room.departureLocation);
        }
        return room.departureLocation === selectedDeparture;
      })
      .filter(room => {
        if (!selectedArrival) return true;
        if (isOther(selectedArrival)) {
          return !optionIds.includes(room.destinationLocation);
        }
        return room.destinationLocation === selectedArrival;
      })
      .filter(
        room =>
          !selectedDate ||
          moment(room.departureTime).format('YYYY-MM-DD') ===
            moment(selectedDate).format('YYYY-MM-DD'),
      )
      .filter(
        room => !hideFullRoom || room.currentParticipant < room.maxParticipant,
      );
  }, [
    roomData,
    selectedDeparture,
    selectedArrival,
    selectedDate,
    hideFullRoom,
  ]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await getRoomList();
      setRefreshKey(prev => prev + 1);
    } catch (error: unknown) {
      console.error('Refresh error:', error);
      const message = error instanceof Error ? error.message : String(error);
      Alert.alert(
        t('common.failure'),
        t('paxi.roomList.loadFailed', {message}),
      );
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', async () => {
      try {
        const statusRes = await paxi_api.get('/user/onboarding-status');
        if (statusRes.data.onboardingStatus === false) {
          navigation.navigate('PaxiIntro');
        } else {
          const infoRes = await api.get('/auth/myInfo');
          setUserUuid(infoRes.data.uuid);
          await getRoomList();
          setRefreshKey(prev => prev + 1);
        }
      } catch (err: unknown) {
        console.error('Error:', err);
        const message = err instanceof Error ? err.message : String(err);
        Alert.alert(t('common.failure'), t('paxi.userCheckFailed', {message}));
      } finally {
        setHasLoaded(true);
      }
    });

    return unsubscribe;
  }, [navigation, t]);

  // 뒤로가기 버튼 처리
  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        backPressCount.current += 1;

        if (backPressCount.current === 1) {
          // 첫 번째 누름: 토스트 메시지 표시
          if (Platform.OS === 'android') {
            ToastAndroid.show(
              t('common.pressBackAgainToExit'),
              ToastAndroid.SHORT,
            );
          }

          // 2초 후 카운터 리셋
          setTimeout(() => {
            backPressCount.current = 0;
          }, 2000);

          return true; // 기본 뒤로가기 동작 방지
        } else if (backPressCount.current === 2) {
          // 두 번째 누름: 앱 종료
          BackHandler.exitApp();
          return true;
        }

        return true;
      };

      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        onBackPress,
      );
      return () => subscription.remove();
    }, [t]),
  );

  return (
    <SafeAreaView style={[backgroundStyle]} edges={['top', 'left', 'right']}>
      <StatusBar
        barStyle={isDarkMode ? 'light-content' : 'dark-content'}
        backgroundColor={backgroundStyle.backgroundColor}
      />
      <Text
        style={{
          color: textColor,
          marginTop: 20,
          marginLeft: 20,
          marginBottom: 10,
          fontSize: 25,
          fontWeight: 'bold',
        }}>
        Paxi
      </Text>

      <ScrollView
        horizontal
        style={styles.conditionNavigatorScroll}
        contentContainerStyle={[styles.conditionNavigatorContent]}
        showsHorizontalScrollIndicator={false}>
        <RefreshButton onPress={onRefresh} />

        <DropdownFilter
          placeholderText={t('paxi.departure')}
          options={getPaxiLocations().filter(
            item => item.id !== selectedArrival,
          )}
          selected={selectedDeparture}
          onSelect={selected => setSelectedDeparture(selected)}
        />

        <DropdownFilter
          placeholderText={t('paxi.arrival')}
          options={getPaxiLocations().filter(
            item => item.id !== selectedDeparture,
          )}
          selected={selectedArrival}
          onSelect={selected => setSelectedArrival(selected)}
        />

        <RoomFilterDatePicker
          selectedDate={selectedDate}
          onDateChange={date => setSelectedDate(date)}
        />
      </ScrollView>

      <TouchableOpacity
        style={styles.checkboxContainer}
        onPress={() => setHideFullRoom(!hideFullRoom)}>
        <View
          style={[
            styles.checkbox,
            {borderColor: isDarkMode ? '#555' : '#D0D0D0'},
            hideFullRoom && {
              backgroundColor: isDarkMode ? '#4F46E5' : 'black', // 다크모드에서 파란색 등으로
              borderColor: isDarkMode ? '#4F46E5' : 'black',
            },
          ]}>
          {hideFullRoom && (
            <Icon
              name="check"
              size={20}
              color="#FFFFFF" // 항상 흰색
              style={styles.checkmark}
            />
          )}
        </View>
        <Text style={{fontSize: 15, color: textColor}}>
          {t('paxi.roomList.hideFull')}
        </Text>
      </TouchableOpacity>

      <FlatList
        ref={listRef}
        style={{flex: 1}}
        data={filteredRoomData}
        keyExtractor={item => item.uuid}
        renderItem={({item}) => (
          <RoomListCard
            roomUuid={item.uuid}
            userUuid={userUuid}
            navigation={navigation as any}
            refreshKey={refreshKey}
          />
        )}
        contentContainerStyle={{padding: 16, paddingBottom: 100}}
        ListEmptyComponent={() =>
          hasLoaded ? (
            <Text style={{fontSize: 16, textAlign: 'center', color: textColor}}>
              {t('paxi.roomList.empty')}
            </Text>
          ) : (
            <ActivityIndicator
              testID="paxi-room-list-loading"
              color={textColor}
            />
          )
        }
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#000000']}
            tintColor={isDarkMode ? '#FFFFFF' : '#000000'}
          />
        }
        initialNumToRender={10}
        windowSize={10}
        removeClippedSubviews
      />

      <View style={styles.floatingButtonWrapper}>
        <TouchableOpacity
          style={[
            styles.floatingButton,
            {
              backgroundColor: isDarkMode ? '#444444' : '#222222',
            },
          ]}
          testID="paxi-create-room"
          accessibilityRole="button"
          accessibilityLabel={t('paxi.form.createTitle')}
          onPress={() => navigation.navigate('CreatePaxiRoomScreen')}>
          <Icon
            name="add"
            size={30}
            color={isDarkMode ? '#cccccc' : '#ffffff'}
          />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

export default PaxiRoomListScreen;

const styles = StyleSheet.create({
  backgroundStyle: {
    flex: 1,
  },
  container: {
    paddingHorizontal: 16,
    paddingTop: 16,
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
    flex: 1,
    textAlign: 'center',
  },
  conditionNavigatorScroll: {
    flexDirection: 'row',
    flexGrow: 0,
    height: 46,
    maxHeight: 46,
  },
  conditionNavigatorContent: {
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 8,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
  button: {
    borderRadius: 20,
    borderWidth: 1,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 15,
  },
  checkboxContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    alignItems: 'center',
    marginVertical: 8,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  checked: {
    backgroundColor: 'black',
    borderColor: 'black',
  },
  checkmark: {
    color: 'white',
    fontSize: 12,
  },
  floatingButtonWrapper: {
    position: 'absolute',
    bottom: 30,
    right: 30,
    width: 60,
    height: 60,
  },
  floatingButton: {
    width: '100%',
    height: '100%',
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
});
