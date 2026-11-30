import React, {useEffect, useState, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useColorScheme,
  StatusBar,
  TouchableOpacity,
  Image,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '@navigation/types';
import {ClubCategoryKey, CLUB_CATEGORIES} from '@interfaces/club';
import api from '@utils/api';
import {getCurrentLocale} from '@utils/i18n';
import {getLocalizedField} from '@utils/locale';
import CommonHeader from '@components/CommonHeader';

type ClubScreenProps = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Club'>;
};

const sortTypes = ['sortAlphabetic', 'sortViews'] as const;

interface ClubItem {
  uuid: string;
  name: string;
  shortDesc: string;
  content: string;
  location: string;
  representative: string;
  contact: string;
  clubType: ClubCategoryKey;
  imageUrl: string;
  views: number;
  homepageUrl: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
}

const ClubScreen: React.FC<ClubScreenProps> = ({navigation}) => {
  const {t} = useTranslation();
  const isDarkMode = useColorScheme() === 'dark';
  const [selectedCategory, setSelectedCategory] =
    useState<ClubCategoryKey>('performance1');
  const [textWidths, setTextWidths] = useState<{[key: string]: number}>({});
  // 칩을 누르면 목록을 맨 위로 올린다.
  // 다시 누르면 부드럽게, 다른 칩이면 새 목록을 바로 맨 위부터 보여준다.
  const listRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [clubs, setClubs] = useState<ClubItem[]>([]);
  const [sortType, setSortType] =
    useState<(typeof sortTypes)[number]>('sortAlphabetic');
  const [isLoading, setIsLoading] = useState(true);

  const backgroundStyle = {
    backgroundColor: isDarkMode ? '#121212' : '#fff',
    flex: 1,
  };

  const textColor = isDarkMode ? '#FFFFFF' : '#000000';

  useEffect(() => {
    const fetchClubs = async () => {
      try {
        const response = await api.get<ClubItem[]>('/introduce/club');
        setClubs(response.data);
      } catch (error) {
        console.error('동아리 데이터 로드 오류:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchClubs();
  }, []);

  const getSortedClubs = (clubs: ClubItem[]) => {
    if (sortType === 'sortAlphabetic') {
      const locale = getCurrentLocale();
      return [...clubs].sort((a, b) =>
        getLocalizedField(a, 'name', locale).localeCompare(
          getLocalizedField(b, 'name', locale),
        ),
      );
    } else {
      return [...clubs].sort((a, b) => b.views - a.views);
    }
  };

  const filteredClubs = getSortedClubs(clubs).filter(
    club => club.clubType === selectedCategory,
  );

  return (
    <SafeAreaView style={backgroundStyle}>
      <StatusBar
        barStyle={isDarkMode ? 'light-content' : 'dark-content'}
        backgroundColor={backgroundStyle.backgroundColor}
      />
      <CommonHeader navigation={navigation} title={t('club.title')} />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.typeNav}
        contentContainerStyle={styles.typeNavContentContainer}>
        {CLUB_CATEGORIES.map(category => (
          <TouchableOpacity
            key={category}
            onPress={() => {
              listRef.current?.scrollTo({
                y: 0,
                animated: category === selectedCategory,
              });
              setSelectedCategory(category);
            }}
            style={styles.typeTabWrapper}>
            <View
              style={{alignItems: 'center'}}
              onLayout={e => {
                const width = e.nativeEvent.layout.width;
                if (textWidths[category] !== width) {
                  setTextWidths(prev => ({...prev, [category]: width}));
                }
              }}>
              <Text
                style={[
                  styles.typeTab,
                  {color: isDarkMode ? '#888' : '#999'},
                  selectedCategory === category && [
                    styles.selectedTypeText,
                    {color: textColor},
                  ],
                ]}>
                {t(`club.categories.${category}`)}
              </Text>
              <View
                style={[
                  styles.underline,
                  {
                    width: textWidths[category],
                    backgroundColor:
                      selectedCategory === category ? textColor : 'transparent',
                  },
                ]}
              />
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={styles.sortButtons}>
        {sortTypes.map(type => (
          <TouchableOpacity
            key={type}
            style={[
              styles.sortButton,
              {borderColor: isDarkMode ? '#555' : '#ccc'},
              sortType === type && [
                styles.activeSort,
                {backgroundColor: textColor},
              ],
            ]}
            onPress={() => {
              listRef.current?.scrollTo({y: 0, animated: type === sortType});
              setSortType(type);
            }}>
            <Text
              style={[
                styles.sortButtonText,
                {color: textColor},
                sortType === type && {color: isDarkMode ? '#000' : '#fff'},
              ]}>
              {t(`common.${type}`)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        ref={listRef}
        showsVerticalScrollIndicator={false}
        style={styles.container}
        contentContainerStyle={{
          paddingBottom: 20,
        }}>
        {isLoading ? (
          <View
            style={[
              styles.contentContainer,
              {backgroundColor: isDarkMode ? '#1A1A1A' : '#fff'},
            ]}>
            <Text style={[styles.tempText, {color: textColor}]}>
              {t('common.loading')}
            </Text>
          </View>
        ) : filteredClubs.length === 0 ? (
          <View
            style={[
              styles.contentContainer,
              {backgroundColor: isDarkMode ? '#1A1A1A' : '#fff'},
            ]}>
            <Text style={[styles.tempText, {color: textColor}]}>
              {t('club.empty')}
            </Text>
          </View>
        ) : (
          filteredClubs.map(club => (
            <TouchableOpacity
              key={club.uuid}
              style={[
                styles.clubCard,
                {backgroundColor: isDarkMode ? '#1A1A1A' : '#fff'},
              ]}
              onPress={() =>
                navigation.navigate('ClubDetail', {
                  clubId: club.uuid,
                  clubName: getLocalizedField(club, 'name', getCurrentLocale()),
                })
              }>
              <View style={styles.cardContent}>
                <View style={styles.imageContainer}>
                  <Image
                    source={
                      club.imageUrl
                        ? {uri: club.imageUrl}
                        : require('../../../assets/icon/POPO_typography_bg_removed_cropped.png')
                    }
                    style={styles.clubImage}
                    resizeMode="contain"
                    // Android는 서버 이미지를 원본 크기로 디코딩하므로 표시 크기로 줄인다
                    resizeMethod="resize"
                  />
                </View>
                <View style={styles.clubInfo}>
                  <Text
                    style={[styles.clubName, {color: textColor}]}
                    numberOfLines={1}>
                    {getLocalizedField(club, 'name', getCurrentLocale())}
                  </Text>
                  <Text
                    style={[
                      styles.clubDescription,
                      {color: isDarkMode ? '#888' : '#666'},
                    ]}
                    numberOfLines={2}>
                    {getLocalizedField(club, 'shortDesc', getCurrentLocale())}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  typeNav: {
    paddingVertical: 8,
    minHeight: 48,
  },
  typeNavContentContainer: {
    paddingHorizontal: 16,
    gap: 12,
  },
  typeTabWrapper: {
    paddingVertical: 8,
    height: 30,
    justifyContent: 'center',
  },
  typeTabInner: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 24,
  },
  textWithUnderline: {
    alignItems: 'center',
    paddingBottom: 4,
  },
  typeTab: {
    fontSize: 16,
    color: '#999',
    paddingHorizontal: 4,
  },
  selectedTypeText: {
    color: '#000',
    fontWeight: 'bold',
  },
  underline: {
    marginTop: 4,
    height: 2,
    borderRadius: 1,
  },
  contentContainer: {
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 6,
  },
  tempText: {
    fontSize: 16,
    textAlign: 'center',
  },
  sortButtons: {
    flexDirection: 'row',
    paddingHorizontal: 15,
    marginBottom: 10,
  },
  sortButton: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 10,
  },
  clubCard: {
    marginBottom: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 6,
    padding: 12,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  imageContainer: {
    width: 100,
    height: 100,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  clubImage: {
    padding: 5,
    width: '100%',
    height: '100%',
  },
  clubInfo: {
    flex: 1,
    marginLeft: 16,
  },
  clubName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  clubDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  activeSort: {
    borderColor: '#000',
  },
  sortButtonText: {
    fontSize: 14,
  },
});

export default ClubScreen;
